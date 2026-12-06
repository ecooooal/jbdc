import {
  DEFAULT_DICTATION_SETTINGS,
  SttError,
  type BenchmarkRow,
  type CorpusEntry,
  type CorpusFolder,
  type CorpusWriter,
  type DictationSettings,
  type Speech,
  type SpeechEngine,
  type SpeechEngineEvent,
  type VoiceDelivery,
  type VoiceDeliveryReading,
} from "./contracts";
import { rawFinalPreview } from "./dictation-run";
import { SPEECH_MODEL_TOTAL_BYTES } from "./model-manifest";

/** What a rendered suite wants the fake speech object to start as. */
export type FakeSpeechOptions = {
  /** What the microphone request answers; a denial is the permission stage error. */
  permission?: "granted" | "denied";
  /** What the disk holds when the surface opens. */
  readiness?: VoiceDeliveryReading;
  /**
   * Holds a download open after its callback is handed over, so a rendered
   * suite can read the downloading state; `finishDownload` or `failDownload`
   * settles it.
   */
  holdDownload?: boolean;
  /** What the f16 benchmark answers; the strip names both models it is given. */
  benchmarkRows?: readonly BenchmarkRow[];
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
  "prepare" | "request-permission" | "start" | "stop" | "cancel" | "release" | "benchmark-f16";

/** One corpus call the surface made, in order; a suite can assert its wiring. */
export type FakeCorpusCall = "pick" | "create" | "record" | "discard";

/** The rows the fake answers when a suite does not name its own. */
const DEFAULT_BENCHMARK_ROWS: readonly BenchmarkRow[] = [
  { model: "q8_0", encodeMs: 1_200, decodeMs: 2_400, batchMs: 300, promptMs: 100 },
  { model: "f16", encodeMs: 1_100, decodeMs: 2_200, batchMs: 300, promptMs: 100 },
];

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
  /** The WAV paths the corpus created, in order. */
  corpusPaths: string[];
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

      // A stop with no text is still one measured run: mirror the engine's run
      // even when the discard leaves no transcript, so the strip keeps it and
      // logcat records the zero.
      if (settled.length === 0) {
        emit({
          type: "run",
          run: {
            audioMs: 0,
            activationMs: 0,
            firstSpeechMs: null,
            finalizeMs: 0,
            draftCount,
            sliceCount: 0,
            sliceEndReasons: [],
            rawFinalCharacters: 0,
            rawFinalPreview: "",
            settings: recordingSettings,
          },
        });
        draftCount = 0;
        slices.clear();
        return;
      }

      const text = settled.map((slice) => slice.text).join(" ");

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

    async benchmarkF16() {
      engineCalls.push("benchmark-f16");

      return options.benchmarkRows ?? DEFAULT_BENCHMARK_ROWS;
    },

    subscribe(listener) {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };

  const delivery: VoiceDelivery = {
    async read() {
      if (verified) return { status: "ready" };

      return {
        status: "not-downloaded",
        resumableBytes: downloaded ? SPEECH_MODEL_TOTAL_BYTES : resumableBytes,
      };
    },

    async download(onProgress) {
      if (options.holdDownload) {
        await new Promise<void>((resolve, reject) => {
          held = { onProgress, resolve, reject };
        });
        downloaded = true;
        resumableBytes = SPEECH_MODEL_TOTAL_BYTES;
        return;
      }

      onProgress(SPEECH_MODEL_TOTAL_BYTES);
      downloaded = true;
      resumableBytes = SPEECH_MODEL_TOTAL_BYTES;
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
  const corpusPaths: string[] = [];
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
      const recording = { folder, fileName, path: `${folder.uri}/${fileName}` };

      corpusPaths.push(recording.path);

      return recording;
    },

    async record(recording, text) {
      corpusCalls.push("record");
      corpusEntries.push({ audio: recording.fileName, text });
    },

    async discard(recording) {
      corpusCalls.push("discard");
      corpusDiscards.push(recording.path);
    },
  };

  function reportDownloadProgress(bytes: number): void {
    held?.onProgress(Math.min(Math.max(bytes, 0), SPEECH_MODEL_TOTAL_BYTES));
  }

  function finishDownload(): void {
    const pending = held;

    held = null;
    if (!pending) return;

    pending.onProgress(SPEECH_MODEL_TOTAL_BYTES);
    downloaded = true;
    resumableBytes = SPEECH_MODEL_TOTAL_BYTES;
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
    corpusPaths,
    corpusDiscards,
  };
}
