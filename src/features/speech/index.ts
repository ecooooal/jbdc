/**
 * Speech — the offline dictation capability. It owns the `SpeechEngine`
 * and `CorpusWriter` contracts, the Voice Feature's model
 * manifest and readiness, the transcript builder, the A7 corpus pairing, and
 * the one structured line every run logs. It imports no recognizer, file
 * system, database, or React; the adapters sit behind these contracts and CI
 * uses the fake.
 */
export { DEFAULT_DICTATION_SETTINGS, RECORDING_LIMIT_MS, SttError } from "./lib/contracts";
export { formatDictationRun } from "./lib/dictation-run";
export { SPEECH_MODEL_FILES } from "./lib/model-manifest";
export type { SpeechModelManifest } from "./lib/model-manifest";
export { createVoiceDelivery } from "./lib/voice-delivery";
export { voiceModelFile } from "./lib/voice-model-files";
export type {
  CorpusFolder,
  CorpusRecording,
  DictationRun,
  DictationSettings,
  Speech,
  SpeechEngine,
  Transcript,
} from "./lib/contracts";
