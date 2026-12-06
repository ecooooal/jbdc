/**
 * Speech — Expo entry. The app root builds the one real speech object from
 * these adapters; whisper.rn and the file system enter the app only here.
 */
export { createExpoSpeechEngine } from "./lib/expo-speech-engine";
export { createExpoVoiceDelivery } from "./lib/expo-voice-delivery";
export { createExpoCorpusWriter } from "./lib/expo-corpus-writer";
