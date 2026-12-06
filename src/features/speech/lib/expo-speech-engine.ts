import { File, type PickSingleFileResult } from "expo-file-system";
import { PermissionsAndroid, Platform, type PermissionStatus } from "react-native";
import { initWhisper, initWhisperVad } from "whisper.rn";
import type { BenchResult, WhisperContext, WhisperVadContext } from "whisper.rn";
import { AudioPcmStreamAdapter } from "whisper.rn/realtime-transcription/adapters/AudioPcmStreamAdapter";
import {
  RealtimeTranscriber,
  type RealtimeTranscribeEvent,
  type RealtimeSliceEndReason,
  type RealtimeVadEvent,
} from "whisper.rn/realtime-transcription/index";
import {
  DEFAULT_DICTATION_SETTINGS,
  SttError,
  type BenchmarkRow,
  type DictationSettings,
  type SliceEndReason,
  type SpeechEngine,
  type SpeechEngineEvent,
  type Transcript,
} from "./contracts";
import { rawFinalPreview } from "./dictation-run";
import { createExpoWavFileWriterFs } from "./expo-wav-file-writer-fs";
import { SPEECH_BENCH_F16_FILE_NAME, SPEECH_MODEL_FILES } from "./model-manifest";
import { ensureMicrophonePermission, type MicrophoneAnswer } from "./permission";
import {
  recordingAction,
  RECORDING_LIMIT_MS,
  type RecordingAction,
  type RecordingFacts,
} from "./recording-rule";
import { buildTranscript, type TranscriptSlice } from "./transcript";
import { voiceModelFile } from "./voice-model-files";

/** How often the recording-end rule is checked; it is not a reducer clock. */
const SILENCE_POLL_MS = 250;
/** 16 kHz is 16 samples per millisecond. */
const SAMPLES_PER_MS = 16;

const MODEL_FAILED = "The Voice Feature could not start.";
const ENGINE_FAILED = "Speech recognition stopped.";
const AUDIO_FAILED = "The microphone could not start.";
const PERMISSION_DENIED = "Microphone off.";
const BENCH_FILE_FAILED = "The f16 model could not be read.";
const BENCH_FAILED = "The benchmark could not run.";

const [WHISPER_MODEL, VAD_MODEL] = SPEECH_MODEL_FILES;
const THREADS = 4;

/** One whisper bench result as the diagnostics strip's row. */
function benchmarkRow(model: BenchmarkRow["model"], result: BenchResult): BenchmarkRow {
  return {
    model,
    encodeMs: result.encodeMs,
    decodeMs: result.decodeMs,
    batchMs: result.batchMs,
    promptMs: result.promptMs,
  };
}

/** whisper's slice reasons as the diagnostics row names them. */
function sliceEndReason(reason: RealtimeSliceEndReason | undefined): SliceEndReason {
  switch (reason) {
    case "pause":
      return "silence";
    case "max_duration":
      return "max_speech";
    default:
      return "end_of_stream";
  }
}

function permissionAnswer(status: PermissionStatus): MicrophoneAnswer {
  if (status === PermissionsAndroid.RESULTS.GRANTED) return "granted";
  if (status === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) return "never-ask-again";

  return "denied";
}

/**
 * The app's speech engine: whisper.rn's whisper and VAD contexts stay resident
 * for the session, and each recording gets a fresh realtime transcriber and
 * audio stream so no prompt leaks between recordings. Drafts are provisional
 * text; finals are collected by slice and become the one Transcript on stop.
 * Failures reach the surface through the error channel, never by throwing from
 * stop or cancel. Device-only: Jest never imports this file.
 */
export function createExpoSpeechEngine(): SpeechEngine {
  const listeners = new Set<(event: SpeechEngineEvent) => void>();
  const finals = new Map<number, TranscriptSlice>();

  let whisperContext: WhisperContext | null = null;
  let vadContext: WhisperVadContext | null = null;
  let preparing: Promise<void> | null = null;

  let transcriber: RealtimeTranscriber | null = null;
  let recording = false;
  let stopping: Promise<void> | null = null;
  let discard = false;

  let lastSpeechAt = 0;
  let startedAt = 0;
  let liveAt = 0;
  let firstSpeechAt = 0;
  let activationMs = 0;
  let draftCount = 0;
  let maxEndSample = 0;
  let heardSpeech = false;
  let settings: DictationSettings = DEFAULT_DICTATION_SETTINGS;
  let sliceEndReasons = new Map<number, SliceEndReason>();
  let silenceTimer: ReturnType<typeof setInterval> | null = null;
  let limitTimer: ReturnType<typeof setTimeout> | null = null;

  function emit(event: SpeechEngineEvent): void {
    for (const listener of [...listeners]) {
      try {
        listener(event);
      } catch {
        // A surface's listener must not take the engine down.
      }
    }
  }

  function fail(stage: SttError["stage"], message: string): void {
    emit({ type: "error", error: new SttError(stage, message) });
  }

  function clearTimers(): void {
    if (silenceTimer !== null) clearInterval(silenceTimer);
    if (limitTimer !== null) clearTimeout(limitTimer);

    silenceTimer = null;
    limitTimer = null;
  }

  async function releaseContexts(): Promise<void> {
    const whisper = whisperContext;
    const vad = vadContext;

    whisperContext = null;
    vadContext = null;

    await whisper?.release().catch(() => {});
    await vad?.release().catch(() => {});
  }

  async function prepareContexts(): Promise<void> {
    if (whisperContext !== null && vadContext !== null) return;

    const whisperFile = voiceModelFile(WHISPER_MODEL.fileName);
    const vadFile = voiceModelFile(VAD_MODEL.fileName);

    if (!whisperFile.exists || !vadFile.exists) {
      fail("model", MODEL_FAILED);
      return;
    }

    try {
      whisperContext = await initWhisper({ filePath: whisperFile.uri });
      vadContext = await initWhisperVad({ filePath: vadFile.uri });
    } catch {
      await releaseContexts();
      fail("model", MODEL_FAILED);
    }
  }

  function handleTranscribe(event: RealtimeTranscribeEvent): void {
    if (event.type !== "transcribe" || !event.data) return;

    maxEndSample = Math.max(maxEndSample, event.endSample ?? 0);

    const text = event.data.result;

    if (!event.isFinal) {
      draftCount += 1;
      emit({ type: "provisional", sliceIndex: event.sliceIndex, text: text.trim() });
      return;
    }

    const known = finals.has(event.sliceIndex);
    finals.set(event.sliceIndex, {
      sliceIndex: event.sliceIndex,
      startSample: event.startSample ?? 0,
      text,
      segments: event.data.segments,
    });
    sliceEndReasons.set(event.sliceIndex, sliceEndReason(event.endReason));

    // A repeated final of the same slice replaces the collected final quietly.
    if (!known) emit({ type: "slice-settled", sliceIndex: event.sliceIndex, text: text.trim() });
  }

  function handleVad(event: RealtimeVadEvent): void {
    if (event.type !== "speech_start" && event.type !== "speech_continue") return;

    if (!heardSpeech) firstSpeechAt = Date.now();
    heardSpeech = true;
    lastSpeechAt = Date.now();
  }

  function handleError(): void {
    fail("engine", ENGINE_FAILED);
  }

  async function prepareEngine(): Promise<void> {
    if (whisperContext !== null && vadContext !== null) return;
    if (preparing !== null) return preparing;

    preparing = prepareContexts();

    try {
      await preparing;
    } finally {
      preparing = null;
    }
  }

  async function stopForSilence(): Promise<void> {
    if (!recording || stopping !== null) return;

    // Nothing was heard, so there is no transcript to keep.
    discard = true;
    await stop();
    emit({ type: "silence" });
  }

  function recordingFacts(): RecordingFacts {
    const now = Date.now();

    return { heardSpeech, idleMs: now - lastSpeechAt, elapsedMs: now - startedAt };
  }

  /** Maps the pure rule's answer to the engine's events and stops. */
  function applyRecordingAction(action: RecordingAction): void {
    switch (action) {
      case "continue":
        return;
      case "settle":
        void stop();
        return;
      case "discard":
        void stopForSilence();
        return;
      case "limit":
        emit({ type: "limit-reached" });
        void stop();
    }
  }

  function stop(): Promise<void> {
    if (stopping !== null) return stopping;

    const active = transcriber;
    if (!recording || active === null) return Promise.resolve();

    const shouldDiscard = discard;
    discard = false;
    recording = false;
    clearTimers();

    const finalize = async () => {
      const finalizedAt = Date.now();
      let capturedSamples = 0;

      try {
        // Captured before stop(): stop() resets the transcriber's counters.
        capturedSamples = active.getStatistics().audioStats.accumulatedSamples;
      } catch {
        // The last slice's end is the fallback when statistics are unavailable.
      }

      try {
        // stop() closes the open slice with end_of_stream and waits for its
        // final; the finals have already reached handleTranscribe by now.
        await active.stop();

        const ordered = [...finals.values()].sort(
          (left, right) => left.sliceIndex - right.sliceIndex,
        );
        const audioMs = Math.round((capturedSamples || maxEndSample) / SAMPLES_PER_MS);
        const finalizeMs = Date.now() - finalizedAt;
        const rawText = ordered
          .map((slice) => slice.text.trim())
          .filter((text) => text.length > 0)
          .join(" ");

        // The run lands even when the text is discarded, so a silent press's
        // raw final text can tune minAvgLogprob from evidence.
        emit({
          type: "run",
          run: {
            audioMs,
            activationMs,
            firstSpeechMs: firstSpeechAt === 0 ? null : Math.max(0, firstSpeechAt - liveAt),
            finalizeMs,
            draftCount,
            sliceCount: ordered.length,
            sliceEndReasons: ordered.map(
              (slice) => sliceEndReasons.get(slice.sliceIndex) ?? "end_of_stream",
            ),
            rawFinalCharacters: [...rawText].length,
            rawFinalPreview: rawFinalPreview(rawText),
            settings,
          },
        });

        if (!shouldDiscard) {
          const transcript: Transcript = buildTranscript(ordered, {
            language: "en",
            audioMs,
            finalizeMs,
          });

          emit({ type: "transcript", transcript });
        }
      } catch {
        fail("engine", ENGINE_FAILED);
      } finally {
        finals.clear();
        sliceEndReasons = new Map();
        maxEndSample = 0;
        heardSpeech = false;
        lastSpeechAt = 0;
        firstSpeechAt = 0;
        startedAt = 0;
        liveAt = 0;
        activationMs = 0;
        draftCount = 0;
        settings = DEFAULT_DICTATION_SETTINGS;
        transcriber = null;

        // A start waits for the previous audio stream to be released.
        await active.release().catch(() => {});
        stopping = null;
      }
    };

    stopping = finalize();

    return stopping;
  }

  async function cancel(): Promise<void> {
    if (stopping !== null) {
      await stopping;
      return;
    }

    if (!recording) return;

    discard = true;
    await stop();
  }

  return {
    prepare: prepareEngine,

    async requestPermission() {
      if (Platform.OS !== "android") return;

      try {
        await ensureMicrophonePermission(async () =>
          permissionAnswer(
            await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO),
          ),
        );
      } catch (caught) {
        if (caught instanceof SttError) throw caught;

        throw new SttError("permission", PERMISSION_DENIED);
      }
    },

    async start(nextSettings, audioOutputPath) {
      if (recording || stopping !== null) return;

      const requestedAt = Date.now();
      const activeSettings = nextSettings;

      if (Platform.OS === "android") {
        const granted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);

        if (!granted) {
          fail("permission", PERMISSION_DENIED);
          return;
        }
      }

      await prepareEngine();
      if (whisperContext === null || vadContext === null) return;

      const audioStream = new AudioPcmStreamAdapter();
      const next = new RealtimeTranscriber(
        {
          whisperContext,
          vadContext,
          audioStream,
          // The WAV writer exists only when a corpus path is set; whisper's
          // writer then keeps the captured audio beside the transcript.
          fs: audioOutputPath === undefined ? undefined : createExpoWavFileWriterFs(),
        },
        {
          vadPreset: "default",
          audioOutputPath,
          vadOptions: { maxSpeechDurationS: activeSettings.maxSliceSeconds },
          // 'auto' fits the encoder window to each slice. Without it every slice
          // pays the model's full 30 s encode, so a 2 s tail costs as much as a
          // 15 s one.
          transcribeOptions: {
            language: "en",
            maxThreads: THREADS,
            suppressNst: true,
            audioCtx: "auto",
          },
          // Provisional text does not need a final's cost. whisper.rn's docs
          // recommend this set; it keeps the drafts from taking the finals' CPU.
          draftTranscribeOptions: {
            language: "en",
            maxThreads: 2,
            audioCtx: "auto",
            maxTokens: 64,
            singleSegment: true,
            temperatureInc: 0,
          },
          minAvgLogprob: activeSettings.minAvgLogprob ?? undefined,
          realtimeProcessingPauseMs: 400,
          promptPreviousSlices: true,
          audioStreamConfig: {
            sampleRate: 16_000,
            channels: 1,
            bitsPerSample: 16,
            audioSource: activeSettings.audioSource,
            // 100 ms at 16 kHz mono 16-bit. The stream drops its first two
            // buffers to shed the click, so the 16 KB default lost 1.02 s of
            // speech on every start; this bounds the loss to 200 ms.
            bufferSize: 3_200,
          },
        },
        {
          // Drafts off skips every provisional decode but keeps the finals.
          onBeginTranscribe: async ({ isFinal }) => activeSettings.drafts || isFinal,
          onTranscribe: handleTranscribe,
          onVad: handleVad,
          onError: handleError,
        },
      );

      settings = activeSettings;
      finals.clear();
      sliceEndReasons = new Map();
      maxEndSample = 0;
      heardSpeech = false;
      discard = false;
      draftCount = 0;
      firstSpeechAt = 0;
      liveAt = 0;
      activationMs = 0;
      lastSpeechAt = Date.now();
      startedAt = Date.now();
      recording = true;
      transcriber = next;

      try {
        // Resolves only after the audio stream's start call, so the control's
        // "Listening" is the microphone actually being open.
        await next.start();
        liveAt = Date.now();
        activationMs = liveAt - requestedAt;
      } catch {
        recording = false;
        transcriber = null;
        await next.release().catch(() => {});
        fail("audio", AUDIO_FAILED);
        return;
      }

      limitTimer = setTimeout(() => {
        if (!recording) return;

        applyRecordingAction(recordingAction(recordingFacts()));
      }, RECORDING_LIMIT_MS);

      // Five seconds without speech ends the recording; with text it settles,
      // and a silent press is discarded with the "Nothing heard" fact.
      silenceTimer = setInterval(() => {
        if (!recording) return;

        applyRecordingAction(recordingAction(recordingFacts()));
      }, SILENCE_POLL_MS);
    },

    stop,

    cancel,

    async release() {
      await cancel();
      await releaseContexts();
    },

    async benchmarkF16() {
      let picked: PickSingleFileResult;

      try {
        picked = await File.pickFileAsync({ mimeTypes: ["*/*"] });
      } catch {
        throw new SttError("model", BENCH_FILE_FAILED);
      }

      if (picked.canceled) return null;

      const destination = voiceModelFile(SPEECH_BENCH_F16_FILE_NAME);

      try {
        await picked.result.copy(destination, { overwrite: true });
      } catch {
        throw new SttError("model", BENCH_FILE_FAILED);
      }

      await prepareEngine();
      if (whisperContext === null) throw new SttError("model", MODEL_FAILED);

      let f16: WhisperContext;

      // The picked file is the model stage: a file whisper cannot open rejects
      // with `model`, the same stage as a failed copy.
      try {
        f16 = await initWhisper({ filePath: destination.uri });
      } catch {
        throw new SttError("model", BENCH_FILE_FAILED);
      }

      try {
        // Sequential, so each model measures the device without the other's
        // thread pool in the way.
        const q8Bench = await whisperContext.bench(THREADS);
        const f16Bench = await f16.bench(THREADS);

        return [benchmarkRow("q8_0", q8Bench), benchmarkRow("f16", f16Bench)];
      } catch {
        throw new SttError("engine", BENCH_FAILED);
      } finally {
        await f16.release().catch(() => {});
      }
    },

    subscribe(listener) {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
}
