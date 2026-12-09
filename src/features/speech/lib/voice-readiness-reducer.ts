/**
 * The Voice Feature's readiness: one reducer shared by the Edit control and
 * the Voice Feature screen, so a download started on one is visible on the
 * other on return. It never reads the disk or the network; the screen reads
 * the delivery and sends the answer as a fact.
 */

import type { SpeechModelFile } from "./model-manifest";

/** One manifest file's share of the running download. */
export type VoiceFileProgress = {
  /** The manifest entry's name; no screen shows it. */
  fileName: string;
  /** Bytes of this file on disk so far. */
  bytes: number;
  /** The manifest entry's published size. */
  totalBytes: number;
  /** True once this file holds its published size. */
  complete: boolean;
};

/** What the disk and the download have made true right now. */
export type VoiceReadinessState =
  | { status: "not-downloaded"; resumableBytes: number }
  | { status: "downloading"; bytes: number; files: VoiceFileProgress[] }
  | { status: "verifying" }
  | { status: "ready" }
  | { status: "deleting" }
  | { status: "failed"; message: string; resumableBytes: number };

/** What the readiness surface reports as having happened. */
export type VoiceReadinessEvent =
  | { type: "readiness-read"; ready: boolean; resumableBytes: number }
  | { type: "download-pressed" }
  | { type: "download-progress"; bytes: number }
  | { type: "download-finished" }
  | { type: "download-failed"; message: string }
  | { type: "verify-finished" }
  | { type: "verify-failed"; message: string; resumableBytes: number }
  | { type: "delete-pressed" }
  | { type: "deleted" }
  | { type: "delete-failed" };

/** What the reducer asks the delivery to perform. */
export type VoiceReadinessEffect = { type: "download" } | { type: "verify" } | { type: "delete" };

export type VoiceReadinessResult = {
  state: VoiceReadinessState;
  effects: VoiceReadinessEffect[];
};

function answer(
  state: VoiceReadinessState,
  ...effects: VoiceReadinessEffect[]
): VoiceReadinessResult {
  return { state, effects };
}

export function createInitialVoiceReadinessState(): VoiceReadinessState {
  return { status: "not-downloaded", resumableBytes: 0 };
}

/**
 * The readiness rule over the manifest it is given: the aggregate bytes split,
 * in manifest order, into each file's own progress. The delivery fetches the
 * files one at a time in that order, so every earlier file is complete before
 * a later one holds a byte.
 */
export function createVoiceReadinessReducer(files: readonly SpeechModelFile[]) {
  /** Splits the aggregate bytes into each manifest file's share, in order. */
  function filesAt(aggregate: number): VoiceFileProgress[] {
    let remaining = Math.max(aggregate, 0);

    return files.map((file) => {
      const bytes = Math.min(remaining, file.bytes);
      remaining -= bytes;

      return {
        fileName: file.fileName,
        bytes,
        totalBytes: file.bytes,
        complete: bytes >= file.bytes,
      };
    });
  }

  /**
   * A download begins at the bytes already on disk, whether the screen found
   * them on open or the last attempt left them behind; Retry resumes rather than
   * starting over. Verification follows a finished download and either turns the
   * feature ready or deletes the bad file and offers Retry.
   */
  return function voiceReadinessReducer(
    state: VoiceReadinessState,
    event: VoiceReadinessEvent,
  ): VoiceReadinessResult {
    switch (event.type) {
      case "readiness-read":
        // A read that arrives mid-transition would undo work already in flight.
        if (
          state.status === "downloading" ||
          state.status === "verifying" ||
          state.status === "deleting"
        ) {
          return answer(state);
        }
        return answer(
          event.ready
            ? { status: "ready" }
            : { status: "not-downloaded", resumableBytes: event.resumableBytes },
        );
      case "download-pressed":
        if (state.status !== "not-downloaded" && state.status !== "failed") {
          return answer(state);
        }
        return answer(
          {
            status: "downloading",
            bytes: state.resumableBytes,
            files: filesAt(state.resumableBytes),
          },
          { type: "download" },
        );
      case "download-progress":
        if (state.status !== "downloading") return answer(state);
        return answer({ status: "downloading", bytes: event.bytes, files: filesAt(event.bytes) });
      case "download-finished":
        if (state.status !== "downloading") return answer(state);
        return answer({ status: "verifying" }, { type: "verify" });
      case "download-failed":
        if (state.status !== "downloading") return answer(state);
        return answer({
          status: "failed",
          message: event.message,
          resumableBytes: state.bytes,
        });
      case "verify-finished":
        if (state.status !== "verifying") return answer(state);
        return answer({ status: "ready" });
      case "verify-failed":
        // A mismatch deletes only the failing file; the surviving bytes are
        // Retry's start.
        if (state.status !== "verifying") return answer(state);
        return answer({
          status: "failed",
          message: event.message,
          resumableBytes: event.resumableBytes,
        });
      case "delete-pressed":
        if (state.status !== "ready") return answer(state);
        return answer({ status: "deleting" }, { type: "delete" });
      case "deleted":
        if (state.status !== "deleting") return answer(state);
        return answer({ status: "not-downloaded", resumableBytes: 0 });
      case "delete-failed":
        // The files are still there; the feature is still ready offline.
        if (state.status !== "deleting") return answer(state);
        return answer({ status: "ready" });
    }
  };
}
