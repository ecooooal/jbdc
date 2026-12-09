/**
 * The in-memory store the delivery rule's tests drive. It is the speech
 * package's fake for the port the Expo adapter implements, so a suite can
 * preset a file's size, a resume token, or a digest, and read what the rule
 * downloaded, verified, and deleted without touching the file system.
 */

import type { SpeechModelFile } from "./model-manifest";
import type { VoiceDownloadResume, VoiceFileStore } from "./voice-delivery";

export type FakeVoiceStoreOptions = {
  /** Bytes already on disk, by the manifest's file name. */
  sizes?: Record<string, number>;
  /** Saved resume tokens, by the manifest's file name. */
  resumes?: Record<string, string>;
  /** The digest each file reports; an absent one throws. */
  digests?: Record<string, string>;
  /**
   * Stands in for the network. The default writes the whole file and reports
   * its bytes; a suite may hold, fail, or write only part of it.
   */
  download?: (
    file: SpeechModelFile,
    resume: VoiceDownloadResume | null,
    onBytes: (bytes: number) => void,
  ) => Promise<void>;
};

/** One store the delivery rule can be driven over, with the calls it saw. */
export type FakeVoiceStore = VoiceFileStore & {
  sizes: Map<string, number>;
  resumes: Map<string, string>;
  deleted: string[];
  downloads: { fileName: string; resume: VoiceDownloadResume | null }[];
};

export function createFakeVoiceStore(options: FakeVoiceStoreOptions = {}): FakeVoiceStore {
  const sizes = new Map(Object.entries(options.sizes ?? {}));
  const resumes = new Map(Object.entries(options.resumes ?? {}));
  const digests = new Map(Object.entries(options.digests ?? {}));
  const deleted: string[] = [];
  const downloads: FakeVoiceStore["downloads"] = [];

  return {
    sizes,
    resumes,
    deleted,
    downloads,

    size: (fileName) => sizes.get(fileName) ?? null,

    readResume(fileName) {
      const resumeData = resumes.get(fileName);

      return resumeData === undefined ? null : { fileName, resumeData };
    },

    writeResume(fileName, resume) {
      if (resume === null) resumes.delete(fileName);
      else resumes.set(fileName, resume.resumeData);
    },

    async download(file, resume, onBytes) {
      downloads.push({ fileName: file.fileName, resume });

      if (options.download) return options.download(file, resume, onBytes);

      onBytes(file.bytes);
      sizes.set(file.fileName, file.bytes);
    },

    async digest(fileName) {
      const digest = digests.get(fileName);
      if (digest === undefined) throw new Error(`no digest for ${fileName}`);

      return digest;
    },

    delete(fileName) {
      deleted.push(fileName);
      sizes.delete(fileName);
      resumes.delete(fileName);
    },
  };
}
