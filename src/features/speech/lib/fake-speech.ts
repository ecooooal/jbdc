import {
  DEFAULT_DICTATION_SETTINGS,
  SttError,
  type CorpusEntry,
  type CorpusFolder,
  type CorpusWriter,
  type DictationSettings,
  type Speech,
  type SpeechEngine,
  type SpeechEngineEvent,
  type Transcript,
  type VoiceDelivery,
  type VoiceDeliveryReading,
} from "./contracts";
import { transcriptFileName } from "./corpus-writer";
import { rawFinalPreview } from "./dictation-run";
import { SPEECH_MODEL_MANIFEST, type SpeechModelManifest } from "./model-manifest";

/** What a rendered suite wants the fake speech object to start as. */
export type FakeSpeechOptions = {
  /** What the microphone request answers; a denial is the permission stage error. */
  permission?: "granted" | "denied";
  /** The files the fake delivery carries; the speech manifest unless a suite asks otherwise. */
  manifest?: SpeechModelManifest;
  /** What the disk holds when the surface opens. */
  readiness?: VoiceDeliveryReading;
  /**
   * Holds a download open after its callback is handed over, so a rendered
   * suite can read the downloading state; `finishDownload` or `failDownload`
   * settles it.
   */
  holdDownload?: boolean;
  /** The folder the corpus picker answers; null or absent cancels it. */
  corpusFolder?: CorpusFolder | null;
};

/** One download the suite is holding open, with the way to settle it. */
type HeldDownload = {
  onProgress: (bytes: number) => void;
  resolve: () => void;
  reject: (error: SttError) => void;
};

/** The message a failure uses when the suite names none. */
const DOWNLOAD_STOPPED = "The Voice Feature download stopped. Try again.";

/** One engine call the surface made, in order; a suite can assert its wiring. */
export type FakeEngineCall =
  "prepare" | "request-permission" | "start" | "stop" | "cancel" | "release";

/** One corpus call the surface made, in order; a suite can assert its wiring. */
export type FakeCorpusCall = "pick" | "create" | "record" | "discard";

/**
 * The fake the testing entry exports: one speech object whose engine reports
 * facts on demand and whose delivery is an in-memory disk. CI injects it
 * through the same provider the app uses, so no suite imports whisper.rn, the
 * file system, or the network.
 */
export type FakeSpeech = Speech & {
  /** Reports an engine fact to every subscriber, as the real engine would. */
  emit(event: SpeechEngineEvent): void;
  /** Reports a held download's bytes without finishing it. */
  reportDownloadProgress(bytes: number): void;
  /** Completes a held download: reports the final bytes and resolves it. */
  finishDownload(): void;
  /** Rejects a held download with the delivery's model-stage failure. */
  failDownload(message?: string): void;
  /** The delete flow's calls, in order, so a suite can assert release ran first. */
  deleteSteps: ("release" | "delete")[];
  /** Every engine call the surface asked for, in order. */
  engineCalls: FakeEngineCall[];
  /** Every `start`'s settings, so a suite can read what the strip asked for. */
  startSettings: DictationSettings[];
  /** Every `start`'s audio output path, so a suite can read whether a WAV was asked for. */
  startAudioPaths: (string | undefined)[];
  /** Every corpus call the surface made, in order. */
  corpusCalls: FakeCorpusCall[];
  /** The manifest entries the corpus wrote, in order. */
  corpusEntries: CorpusEntry[];
  /** The settled Transcript's JSON beside each WAV the corpus wrote (`corpus-001.json`), in order. */
  corpusTranscripts: { fileName: string; transcript: Transcript }[];
  /** The WAV paths a discarded run deleted, in order. */
  corpusDiscards: string[];
};

export function createFakeSpeech(options: FakeSpeechOptions = {}): FakeSpeech {
  const listeners = new Set<(event: SpeechEngineEvent) => void>();
  const deleteSteps: ("release" | "delete")[] = [];
  const engineCalls: FakeEngineCall[] = [];
  const startSettings: DictationSettings[] = [];
  const startAudioPaths: (string | undefined)[] = [];
  let recordingSettings = DEFAULT_DICTATION_SETTINGS;
  /** The drafts and finals this recording has reported, by slice. */
  const slices = new Map<number, { text: string; final: boolean }>();

  const manifest = options.manifest ?? SPEECH_MODEL_MANIFEST;
  const totalBytes = manifest.files.reduce((total, file) => total + file.bytes, 0);
  const permission = options.permission ?? "granted";
  let verified = options.readiness?.status === "ready";
  let downloaded = verified;
  let resumableBytes =
    options.readiness?.status === "not-downloaded" ? options.readiness.resumableBytes : 0;
  let held: HeldDownload | null = null;
  let recording = false;
  let draftCount = 0;

  function emit(event: SpeechEngineEvent): void {
    // The fake mirrors the engine: facts it reports become the text a stop
    // would settle, so a rendered suite drives one recording end to end.
    if (event.type === "provisional") {
      draftCount += 1;
      slices.set(event.sliceIndex, { text: event.text, final: false });
    }

    if (event.type === "slice-settled") {
      slices.set(event.sliceIndex, { text: event.text, final: true });
    }

    for (const listener of [...listeners]) listener(event);
  }

  const engine: SpeechEngine = {
    async prepare() {
      engineCalls.push("prepare");
    },

    async requestPermission() {
      engineCalls.push("request-permission");

      if (permission === "denied") throw new SttError("permission", "Microphone off.");
    },

    async start(settings, audioOutputPath) {
      engineCalls.push("start");
      startSettings.push(settings);
      startAudioPaths.push(audioOutputPath);
      recordingSettings = settings;

      if (permission === "denied") {
        emit({ type: "error", error: new SttError("permission", "Microphone off.") });
        return;
      }

      recording = true;
      draftCount = 0;
      slices.clear();
    },

    async stop() {
      engineCalls.push("stop");

      if (!recording) return;

      recording = false;

      const settled = [...slices.entries()]
        .sort(([left], [right]) => left - right)
        .map(([sliceIndex, slice]) => ({ sliceIndex, text: slice.text.trim() }))
        .filter((slice) => slice.text.length > 0);

      const text = settled.map((slice) => slice.text).join(" ");

      // The open slice's final reaches the engine as the transcriber closes it,
      // before the one Transcript is built; report it first so the fake's order
      // is the real engine's order (`whisper-speech-engine.ts`, `stop()`).
      for (const slice of settled) {
        if (slices.get(slice.sliceIndex)?.final === true) continue;

        emit({ type: "slice-settled", sliceIndex: slice.sliceIndex, text: slice.text });
      }

      // A stop with no text is still one measured run, and its empty Transcript
      // is the fact the surface's "Nothing heard" notice reads.
      emit({
        type: "run",
        run: {
          audioMs: 0,
          activationMs: 0,
          firstSpeechMs: null,
          finalizeMs: 0,
          draftCount,
          sliceCount: settled.length,
          sliceEndReasons: settled.map(() => "end_of_stream"),
          rawFinalCharacters: [...text].length,
          rawFinalPreview: rawFinalPreview(text),
          settings: recordingSettings,
        },
      });
      emit({
        type: "transcript",
        transcript: {
          text,
          segments: [],
          language: "en",
          audioMs: 0,
          finalizeMs: 0,
        },
      });
      draftCount = 0;
      slices.clear();
    },

    async cancel() {
      engineCalls.push("cancel");
      recording = false;
      draftCount = 0;
      slices.clear();
    },

    async release() {
      engineCalls.push("release");
      deleteSteps.push("release");
      recording = false;
      draftCount = 0;
      slices.clear();
    },

    subscribe(listener) {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };

  const delivery: VoiceDelivery = {
    manifest,

    async read() {
      if (verified) return { status: "ready" };

      return {
        status: "not-downloaded",
        resumableBytes: downloaded ? totalBytes : resumableBytes,
      };
    },

    async download(onProgress) {
      if (options.holdDownload) {
        await new Promise<void>((resolve, reject) => {
          held = { onProgress, resolve, reject };
        });
        downloaded = true;
        resumableBytes = totalBytes;
        return;
      }

      onProgress(totalBytes);
      downloaded = true;
      resumableBytes = totalBytes;
    },

    async verify() {
      if (!downloaded) {
        throw new SttError("model", "The Voice Feature download is incomplete. Try again.");
      }

      verified = true;
    },

    async delete() {
      deleteSteps.push("delete");
      downloaded = false;
      verified = false;
      resumableBytes = 0;
    },
  };

  const corpusCalls: FakeCorpusCall[] = [];
  const corpusEntries: CorpusEntry[] = [];
  const corpusTranscripts: { fileName: string; transcript: Transcript }[] = [];
  const corpusDiscards: string[] = [];
  let corpusRecordings = 0;

  const corpus: CorpusWriter = {
    async pickFolder() {
      corpusCalls.push("pick");

      return options.corpusFolder ?? null;
    },

    async createRecording(folder) {
      corpusCalls.push("create");
      corpusRecordings += 1;

      const fileName = `corpus-${String(corpusRecordings).padStart(3, "0")}.wav`;

      return { folder, fileName, path: `${folder.uri}/${fileName}` };
    },

    async record(recording, text, transcript) {
      corpusCalls.push("record");
      corpusTranscripts.push({
        fileName: transcriptFileName(recording.fileName),
        transcript,
      });
      corpusEntries.push({ audio: recording.fileName, text });
    },

    async discard(recording) {
      corpusCalls.push("discard");
      corpusDiscards.push(recording.path);
    },
  };

  function reportDownloadProgress(bytes: number): void {
    held?.onProgress(Math.min(Math.max(bytes, 0), totalBytes));
  }

  function finishDownload(): void {
    const pending = held;

    held = null;
    if (!pending) return;

    pending.onProgress(totalBytes);
    downloaded = true;
    resumableBytes = totalBytes;
    pending.resolve();
  }

  function failDownload(message = DOWNLOAD_STOPPED): void {
    const pending = held;

    held = null;
    pending?.reject(new SttError("model", message));
  }

  return {
    engine,
    delivery,
    corpus,
    emit,
    reportDownloadProgress,
    finishDownload,
    failDownload,
    deleteSteps,
    engineCalls,
    startSettings,
    startAudioPaths,
    corpusCalls,
    corpusEntries,
    corpusTranscripts,
    corpusDiscards,
  };
}
