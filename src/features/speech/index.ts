/**
 * Speech — the offline dictation capability. It owns the `SpeechEngine` and
 * `VoiceDelivery` contracts, the Voice Feature's model manifest and readiness,
 * and the transcript builder. It imports no recognizer, file system, database,
 * or React; the adapters sit behind these contracts and CI uses the fake.
 */
export { SttError } from "./lib/contracts";
export type {
  DictationRun,
  DictationSettings,
  Speech,
  SpeechEngine,
  Transcript,
  VoiceDelivery,
} from "./lib/contracts";
