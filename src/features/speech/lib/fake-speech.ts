import {
  SttError,
  type Speech,
  type SpeechEngine,
  type SpeechEngineEvent,
  type VoiceDelivery,
  type VoiceDeliveryReading,
} from "./contracts";
import { SPEECH_MODEL_TOTAL_BYTES } from "./model-manifest";

/** What a rendered suite wants the fake speech object to start as. */
export type FakeSpeechOptions = {
  /** What the microphone request answers; a denial is the permission stage error. */
  permission?: "granted" | "denied";
  /** What the disk holds when the surface opens. */
  readiness?: VoiceDeliveryReading;
};

/**
 * The fake the testing entry exports: one speech object whose engine reports
 * facts on demand and whose delivery is an in-memory disk. CI injects it
 * through the same provider the app uses, so no suite imports whisper.rn, the
 * file system, or the network.
 */
export type FakeSpeech = Speech & {
  /** Reports an engine fact to every subscriber, as the real engine would. */
  emit(event: SpeechEngineEvent): void;
};

export function createFakeSpeech(options: FakeSpeechOptions = {}): FakeSpeech {
  const listeners = new Set<(event: SpeechEngineEvent) => void>();

  const permission = options.permission ?? "granted";
  let verified = options.readiness?.status === "ready";
  let downloaded = verified;
  let resumableBytes =
    options.readiness?.status === "not-downloaded" ? options.readiness.resumableBytes : 0;

  function emit(event: SpeechEngineEvent): void {
    for (const listener of [...listeners]) listener(event);
  }

  const engine: SpeechEngine = {
    async prepare() {},

    async requestPermission() {
      if (permission === "denied") throw new SttError("permission", "Microphone off.");
    },

    async start() {
      if (permission === "denied") {
        emit({ type: "error", error: new SttError("permission", "Microphone off.") });
      }
    },

    async stop() {},

    async cancel() {},

    async release() {},

    subscribe(listener) {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };

  const delivery: VoiceDelivery = {
    async read() {
      if (verified) return { status: "ready" };

      return {
        status: "not-downloaded",
        resumableBytes: downloaded ? SPEECH_MODEL_TOTAL_BYTES : resumableBytes,
      };
    },

    async download(onProgress) {
      onProgress(SPEECH_MODEL_TOTAL_BYTES);
      downloaded = true;
      resumableBytes = SPEECH_MODEL_TOTAL_BYTES;
    },

    async verify() {
      if (!downloaded) {
        throw new SttError("model", "The Voice Feature download is incomplete. Try again.");
      }

      verified = true;
    },

    async delete() {
      downloaded = false;
      verified = false;
      resumableBytes = 0;
    },
  };

  return { engine, delivery, emit };
}
