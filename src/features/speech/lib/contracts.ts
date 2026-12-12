/**
 * The speech package's contracts. A fake and the real whisper.rn engine both
 * satisfy `SpeechEngine`; a fake and the real file-system delivery both
 * satisfy `VoiceDelivery`. Nothing here imports a recognizer, the file system,
 * or the database.
 */

import type { SpeechModelManifest } from "./model-manifest";

/** The stage a speech failure belongs to; the dictation surface's caption shows the message. */
export type SttErrorStage = "permission" | "model" | "engine" | "audio";

/**
 * A speech failure as the dictation reducer receives it: the stage that failed and one
 * sentence for the caption slot. The engine reports these through its error
 * channel; `stop()` and `cancel()` never throw one.
 */
export class SttError extends Error {
  readonly stage: SttErrorStage;

  constructor(stage: SttErrorStage, message: string) {
    super(message);
    this.name = "SttError";
    this.stage = stage;
  }
}

/** One whisper segment, moved onto the recording's 10 ms timeline. */
export type TranscriptSegment = {
  text: string;
  /** Start on the recording's 10 ms timeline. */
  t0: number;
  /** End on the recording's 10 ms timeline. */
  t1: number;
  /** The slice the segment came from, in recording order from 0. */
  sliceIndex: number;
};

/** What one Dictation settled as: the whole text, its segments, and its timings. */
export type Transcript = {
  text: string;
  segments: TranscriptSegment[];
  language: string;
  /** The captured audio's duration. */
  audioMs: number;
  /** Tap-off to the settled Transcript. */
  finalizeMs: number;
};

/** Why one slice stopped being the open slice. */
export type SliceEndReason =
  "end_of_stream" | "max_speech" | "silence" | "limit" | "cancelled" | "error";

/** The settings a Dictation ran with; the diagnostics strip shows them. */
export type DictationSettings = {
  /** Whether the engine emits drafts; they are engine diagnostics only, and the sheet never draws them. */
  drafts: boolean;
  /** The VAD's maximum speech duration for one slice. */
  maxSliceSeconds: 15 | 30;
  /** The audio source passed to the recorder. */
  audioSource: 6 | 7;
  /** The recognizer's average-log-probability floor; null leaves it unset. */
  minAvgLogprob: number | null;
};

/**
 * The shipped average-log-probability floor: a segment whisper is less sure of
 * than this is noise — silence, a pause to think — and is dropped before it can
 * reach the Transcript. The diagnostics strip can turn the floor off until it
 * is toggled back.
 */
const DICTATION_MIN_AVG_LOGPROB = -0.8;

/** The settings a Dictation runs with until the diagnostics strip changes one. */
export const DEFAULT_DICTATION_SETTINGS: DictationSettings = {
  drafts: true,
  maxSliceSeconds: 15,
  audioSource: 6,
  minAvgLogprob: DICTATION_MIN_AVG_LOGPROB,
};

/** A forgotten recording stops at sixty seconds whatever it heard; it is the one automatic ending. */
export const RECORDING_LIMIT_MS = 60_000;

/** The diagnostics row: one Dictation as the strip and logcat see it. */
export type DictationRun = {
  audioMs: number;
  /** Start request to the microphone being live. */
  activationMs: number;
  /** Microphone live to the first speech, or null when nothing was heard. */
  firstSpeechMs: number | null;
  finalizeMs: number;
  draftCount: number;
  sliceCount: number;
  /** One reason per slice, in slice order. */
  sliceEndReasons: SliceEndReason[];
  rawFinalCharacters: number;
  rawFinalPreview: string;
  settings: DictationSettings;
};

/** One fact the engine reports while one recording runs. */
export type SpeechEngineEvent =
  | { type: "provisional"; sliceIndex: number; text: string }
  | { type: "slice-settled"; sliceIndex: number; text: string }
  | { type: "transcript"; transcript: Transcript }
  /** One Dictation's diagnostics row, emitted once the recording stops. */
  | { type: "run"; run: DictationRun }
  | { type: "limit-reached" }
  | { type: "error"; error: SttError };

/**
 * The one contract the Edit surface and the Voice Feature screen inject. The
 * real implementation wraps whisper.rn and the audio stream; CI injects the
 * fake from the testing entry. Operational failures arrive on the event
 * channel; the methods reject only on programming errors.
 */
export type SpeechEngine = {
  /** Loads the resident whisper and VAD contexts; the first Edit open calls it. */
  prepare(): Promise<void>;
  /**
   * Asks for the microphone once Edit opens with the Voice Feature ready. A
   * denial rejects with `SttError` stage `permission` and nothing prompts on
   * the first tap.
   */
  requestPermission(): Promise<void>;
  /**
   * Starts one recording with these settings; resolves after the audio stream
   * starts. The strip's switches decide the next start. With an
   * `audioOutputPath`, the run also writes its captured audio to that WAV; no
   * path leaves WAV recording off.
   */
  start(settings: DictationSettings, audioOutputPath?: string): Promise<void>;
  /**
   * Stops, closes the open slice as `end_of_stream`, emits the settled
   * `transcript` event, and resolves. Idempotent.
   */
  stop(): Promise<void>;
  /** Stops and discards the current recording. Idempotent. */
  cancel(): Promise<void>;
  /** Releases the resident contexts. Idempotent. */
  release(): Promise<void>;
  /** Subscribes to every engine fact; the returned function unsubscribes. */
  subscribe(listener: (event: SpeechEngineEvent) => void): () => void;
};

/** What the disk holds when readiness is read. */
export type VoiceDeliveryReading =
  { status: "not-downloaded"; resumableBytes: number } | { status: "ready" };

/**
 * The Voice Feature's files. `download` resumes from the savable token it kept
 * beside the models; `verify` checks every file against the manifest; `delete`
 * removes them all. Failures arrive as `SttError` stage `model`.
 */
export type VoiceDelivery = {
  /** The files this delivery carries, in download order, and their one total label. */
  readonly manifest: SpeechModelManifest;
  /** Reads the disk: every verified file, or an absence with any resumable bytes. */
  read(): Promise<VoiceDeliveryReading>;
  /** Resumes or starts the download, reporting the aggregate bytes as they land. */
  download(onProgress: (bytes: number) => void): Promise<void>;
  /**
   * Checks both files against the manifest. A SHA-256 mismatch deletes the
   * mismatched file before rejecting with SttError, so there is nothing to
   * resume.
   */
  verify(): Promise<void>;
  /** Deletes both files. */
  delete(): Promise<void>;
};

/** The folder the A7 corpus writes to, picked with the SDK's directory picker. */
export type CorpusFolder = {
  /** The folder's URI; an Android pick answers a content URI. */
  uri: string;
  /** The folder's display name, for the diagnostics strip. */
  name: string;
};

/** One corpus Dictation's WAV inside the export folder. */
export type CorpusRecording = {
  folder: CorpusFolder;
  /** The WAV's URI, handed to the engine as its audio output path. */
  path: string;
  /** The WAV's file name, as the manifest names it. */
  fileName: string;
};

/**
 * One manifest line: a corpus WAV and the text it is expected to produce when
 * replayed. The text the developer typed for the recording is that stored
 * expectation.
 */
export type CorpusEntry = {
  audio: string;
  text: string;
};

/**
 * The developer-only A7 corpus. WAV recording is off until a folder is picked:
 * each recording then writes one WAV into it, and a settled Transcript writes
 * its JSON beside the WAV and appends the manifest entry pairing that WAV
 * with the expected text. A discarded run's WAV is deleted instead. Failures
 * reject with a plain Error; the diagnostics strip shows its message.
 */
export type CorpusWriter = {
  /** Opens the SDK's directory picker; resolves null when it is cancelled. */
  pickFolder(): Promise<CorpusFolder | null>;
  /** Creates the next WAV in the folder and answers the path the engine writes. */
  createRecording(folder: CorpusFolder): Promise<CorpusRecording>;
  /**
   * Writes the settled Transcript as JSON beside the WAV, then appends the
   * manifest entry pairing that WAV with its expected text.
   */
  record(recording: CorpusRecording, text: string, transcript: Transcript): Promise<void>;
  /** Deletes a WAV whose run produced no Transcript. */
  discard(recording: CorpusRecording): Promise<void>;
};

/** The one object a provider injects into the Edit and Voice Feature screens. */
export type Speech = {
  engine: SpeechEngine;
  delivery: VoiceDelivery;
  corpus: CorpusWriter;
};
