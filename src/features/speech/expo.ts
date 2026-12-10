/**
 * Speech — Expo entry. The app root builds the one real speech object from
 * these adapters; whisper.rn and the file system enter the app only here.
 */
export { createWhisperSpeechEngine } from "./lib/whisper-speech-engine";
export { createExpoVoiceDelivery } from "./lib/expo-voice-delivery";
export { createExpoCorpusWriter } from "./lib/expo-corpus-writer";
export { voiceModelFile } from "./lib/voice-model-files";
