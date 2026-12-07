/**
 * Speech — the offline dictation capability. It owns the `SpeechEngine`
 * and `CorpusWriter` contracts, the Voice Feature's model
 * manifest and readiness, the transcript builder, the A7 corpus pairing, and
 * the one structured line every run logs. It imports no recognizer, file
 * system, database, or React; the adapters sit behind these contracts and CI
 * uses the fake.
 */
export { DEFAULT_DICTATION_SETTINGS, SttError } from "./lib/contracts";
export { RECORDING_LIMIT_MS } from "./lib/recording-rule";
export { formatDictationRun } from "./lib/dictation-run";
export type {
  CorpusFolder,
  CorpusRecording,
  DictationRun,
  DictationSettings,
  Speech,
  SpeechEngine,
  Transcript,
} from "./lib/contracts";
