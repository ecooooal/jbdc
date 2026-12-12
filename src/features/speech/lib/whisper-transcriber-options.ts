/**
 * The options one Dictation's transcriber starts with. Built here, apart from
 * the device-only engine, so a suite can drive what the engine asks whisper.rn
 * for — the prompt, the history policy, and the low-confidence floor — without
 * importing the recognizer.
 */

import type { RealtimeOptions } from "whisper.rn/realtime-transcription/index";
import type { DictationSettings } from "./contracts";
import { renderWhisperLexiconPrompt } from "./whisper-lexicon";

/** The four fast cores; the prefill and every decode share them. */
const THREADS = 4;

export type WhisperTranscriberInput = {
  /** The settings the run started with; the strip's switches decide them. */
  settings: DictationSettings;
  /** The corpus WAV's path, when WAV recording is on. */
  audioOutputPath?: string;
};

/**
 * Every Dictation's transcriber options. The prompt is the rendered
 * whisper-lexicon and nothing else: `promptPreviousSlices` is off, so no
 * earlier slice is chained into the next prompt and the whole ~224-token
 * window stays vocabulary. The lexicon biases decoding only — a misheard word
 * stays a misheard word — and the shipped floor drops the segments whisper is
 * unsure of, so a silence or a pause to think never hallucinates into the
 * Transcript.
 */
export function buildWhisperTranscriberOptions({
  settings,
  audioOutputPath,
}: WhisperTranscriberInput): RealtimeOptions {
  return {
    vadPreset: "default",
    audioOutputPath,
    vadOptions: { maxSpeechDurationS: settings.maxSliceSeconds },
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
    // `null` leaves the floor unset; the shipped settings carry the default
    // floor, so a Dictation drops unsure segments unless the diagnostics strip
    // turns the floor off, which lasts until it is toggled back.
    minAvgLogprob: settings.minAvgLogprob ?? undefined,
    realtimeProcessingPauseMs: 400,
    initialPrompt: renderWhisperLexiconPrompt(),
    promptPreviousSlices: false,
    audioStreamConfig: {
      sampleRate: 16_000,
      channels: 1,
      bitsPerSample: 16,
      audioSource: settings.audioSource,
      // 100 ms at 16 kHz mono 16-bit. The stream drops its first two buffers
      // to shed the click, so the 16 KB default lost 1.02 s of speech on every
      // start; this bounds the loss to 200 ms.
      bufferSize: 3_200,
    },
  };
}
