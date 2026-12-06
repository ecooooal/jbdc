/**
 * Speech — the offline dictation capability. It owns the `SpeechEngine` and
 * `VoiceDelivery` contracts, the Voice Feature's model manifest and readiness,
 * the transcript builder, and the one structured line every run logs. It
 * imports no recognizer, file system, database, or React; the adapters sit
 * behind these contracts and CI uses the fake.
 */
export { DEFAULT_DICTATION_SETTINGS, SttError } from "./lib/contracts";
export { formatDictationRun } from "./lib/dictation-run";
export type {
  BenchmarkRow,
  DictationRun,
  DictationSettings,
  Speech,
  SpeechEngine,
  Transcript,
  VoiceDelivery,
} from "./lib/contracts";
