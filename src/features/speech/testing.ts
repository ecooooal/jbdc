/**
 * Speech — test entry. CI injects the fake speech object through the same
 * provider the app uses, so no suite imports whisper.rn, the file system, or
 * the network.
 */
export { createFakeSpeech } from "./lib/fake-speech";
export type { FakeSpeech } from "./lib/fake-speech";
export { createFakeVoiceStore } from "./lib/fake-voice-store";
