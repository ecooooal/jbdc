/**
 * The Voice Feature's delivery rule over a narrow file store. The store keeps
 * the files, their resumable tokens, and their digests; this module decides
 * which file to fetch, what a reading means, and when a download is ready or
 * damaged. The Expo adapter implements the store; CI drives the rule with an
 * in-memory store, so no test imports the file system.
 */

import { SttError, type VoiceDelivery } from "./contracts";
import {
  SPEECH_MODEL_MANIFEST,
  type SpeechModelFile,
  type SpeechModelManifest,
} from "./model-manifest";

/** One file's resumable state, kept beside the models between attempts. */
export type VoiceDownloadResume = {
  fileName: string;
  /** The download task's resumable token. */
  resumeData: string;
};

/** The file operations the delivery asks for; the Expo adapter is mechanical. */
export type VoiceFileStore = {
  /** The file's bytes on disk, or null when it is absent. */
  size(fileName: string): number | null;
  /** The token kept for this file, if any. */
  readResume(fileName: string): VoiceDownloadResume | null;
  /** Writes a token, or clears this file's token with null. */
  writeResume(fileName: string, resume: VoiceDownloadResume | null): void;
  /**
   * Downloads or resumes one file, reporting its bytes written so far. On
   * failure the partial file and a fresh token stay behind for the next try.
   */
  download(
    file: SpeechModelFile,
    resume: VoiceDownloadResume | null,
    onBytes: (bytes: number) => void,
  ): Promise<void>;
  /** The file's lowercase SHA-256 digest. */
  digest(fileName: string): Promise<string>;
  /** Deletes the file when it exists. */
  delete(fileName: string): void;
};

const DOWNLOAD_STOPPED = "The Voice Feature download stopped. Try again.";
const DOWNLOAD_INCOMPLETE = "The Voice Feature download is incomplete. Try again.";
const DOWNLOAD_DAMAGED = "The Voice Feature download is damaged. Try again.";
const DELETE_FAILED = "The Voice Feature could not be deleted.";

/** The bytes of every file on disk, counting a short file as what it holds. */
function bytesOnDisk(store: VoiceFileStore, files: readonly SpeechModelFile[]): number {
  return files.reduce((total, file) => {
    const size = store.size(file.fileName) ?? 0;

    return total + Math.min(Math.max(size, 0), file.bytes);
  }, 0);
}

/**
 * The real delivery's rule, parameterized over the manifest it fetches and the
 * store it fetches through: a reading trusts the files' published sizes, a
 * download resumes each file from the token kept beside the models and reports
 * the aggregate bytes, verification deletes a file that fails its SHA-256, and
 * deletion removes the files and their tokens. Both stacks share it, and the
 * speech suites drive it with the speech manifest's default. Failures are
 * `model` stage errors, so the Voice Feature screen has one sentence to show.
 */
export function createVoiceDelivery(
  store: VoiceFileStore,
  manifest: SpeechModelManifest = SPEECH_MODEL_MANIFEST,
): VoiceDelivery {
  const files = manifest.files;

  return {
    manifest,

    async read() {
      const complete = files.every((file) => (store.size(file.fileName) ?? 0) >= file.bytes);

      return complete
        ? { status: "ready" }
        : { status: "not-downloaded", resumableBytes: bytesOnDisk(store, files) };
    },

    async download(onProgress) {
      let completed = 0;
      let reported = -1;

      /** A store may report a file's last byte before the next file starts. */
      const report = (bytes: number) => {
        if (bytes === reported) return;

        reported = bytes;
        onProgress(bytes);
      };

      for (const file of files) {
        const size = store.size(file.fileName) ?? 0;

        if (size >= file.bytes) {
          completed += file.bytes;
          store.writeResume(file.fileName, null);
          report(completed);
          continue;
        }

        const resume = size > 0 ? store.readResume(file.fileName) : null;

        try {
          await store.download(file, resume, (bytes) => {
            report(completed + Math.min(bytes, file.bytes));
          });
        } catch {
          throw new SttError("model", DOWNLOAD_STOPPED);
        }

        // A paused download resolves instead of rejecting, so the disk is the
        // only proof of completion; a short file keeps its token for next time.
        if ((store.size(file.fileName) ?? 0) < file.bytes) {
          throw new SttError("model", DOWNLOAD_STOPPED);
        }

        completed += file.bytes;
        store.writeResume(file.fileName, null);
        report(completed);
      }
    },

    async verify() {
      for (const file of files) {
        if ((store.size(file.fileName) ?? 0) < file.bytes) {
          throw new SttError("model", DOWNLOAD_INCOMPLETE);
        }
      }

      for (const file of files) {
        let digest: string;

        try {
          digest = await store.digest(file.fileName);
        } catch {
          throw new SttError("model", DOWNLOAD_INCOMPLETE);
        }

        if (digest.toLowerCase() === file.sha256.toLowerCase()) continue;

        try {
          store.delete(file.fileName);
        } catch {
          throw new SttError("model", DELETE_FAILED);
        }

        store.writeResume(file.fileName, null);
        throw new SttError("model", DOWNLOAD_DAMAGED);
      }
    },

    async delete() {
      for (const file of files) {
        try {
          store.delete(file.fileName);
        } catch {
          throw new SttError("model", DELETE_FAILED);
        }

        store.writeResume(file.fileName, null);
      }
    },
  };
}
