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
  /**
   * Holds a download open after its callback is handed over, so a rendered
   * suite can read the downloading state; `finishDownload` or `failDownload`
   * settles it.
   */
  holdDownload?: boolean;
};

/** One download the suite is holding open, with the way to settle it. */
type HeldDownload = {
  onProgress: (bytes: number) => void;
  resolve: () => void;
  reject: (error: SttError) => void;
};

/** The message a failure uses when the suite names none. */
const DOWNLOAD_STOPPED = "The Voice Feature download stopped. Try again.";

/**
 * The fake the testing entry exports: one speech object whose engine reports
 * facts on demand and whose delivery is an in-memory disk. CI injects it
 * through the same provider the app uses, so no suite imports whisper.rn, the
 * file system, or the network.
 */
export type FakeSpeech = Speech & {
  /** Reports an engine fact to every subscriber, as the real engine would. */
  emit(event: SpeechEngineEvent): void;
  /** Reports a held download's bytes without finishing it. */
  reportDownloadProgress(bytes: number): void;
  /** Completes a held download: reports the final bytes and resolves it. */
  finishDownload(): void;
  /** Rejects a held download with the delivery's model-stage failure. */
  failDownload(message?: string): void;
  /** The delete flow's calls, in order, so a suite can assert release ran first. */
  deleteSteps: ("release" | "delete")[];
};

export function createFakeSpeech(options: FakeSpeechOptions = {}): FakeSpeech {
  const listeners = new Set<(event: SpeechEngineEvent) => void>();
  const deleteSteps: ("release" | "delete")[] = [];

  const permission = options.permission ?? "granted";
  let verified = options.readiness?.status === "ready";
  let downloaded = verified;
  let resumableBytes =
    options.readiness?.status === "not-downloaded" ? options.readiness.resumableBytes : 0;
  let held: HeldDownload | null = null;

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

    async release() {
      deleteSteps.push("release");
    },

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
      if (options.holdDownload) {
        await new Promise<void>((resolve, reject) => {
          held = { onProgress, resolve, reject };
        });
        downloaded = true;
        resumableBytes = SPEECH_MODEL_TOTAL_BYTES;
        return;
      }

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
      deleteSteps.push("delete");
      downloaded = false;
      verified = false;
      resumableBytes = 0;
    },
  };

  function reportDownloadProgress(bytes: number): void {
    held?.onProgress(Math.min(Math.max(bytes, 0), SPEECH_MODEL_TOTAL_BYTES));
  }

  function finishDownload(): void {
    const pending = held;

    held = null;
    if (!pending) return;

    pending.onProgress(SPEECH_MODEL_TOTAL_BYTES);
    downloaded = true;
    resumableBytes = SPEECH_MODEL_TOTAL_BYTES;
    pending.resolve();
  }

  function failDownload(message = DOWNLOAD_STOPPED): void {
    const pending = held;

    held = null;
    pending?.reject(new SttError("model", message));
  }

  return {
    engine,
    delivery,
    emit,
    reportDownloadProgress,
    finishDownload,
    failDownload,
    deleteSteps,
  };
}
