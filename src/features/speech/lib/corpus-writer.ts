/**
 * The A7 corpus rule over a narrow file store. The store picks a folder,
 * lists its names, creates a WAV, writes the settled Transcript's JSON beside
 * it, appends manifest lines, and deletes a discarded WAV; this module
 * decides the next number and what one manifest entry pairs. The Expo adapter
 * implements the store; CI drives the rule with an in-memory folder, so no
 * test imports the file system.
 */

import type { CorpusEntry, CorpusFolder, CorpusWriter, Transcript } from "./contracts";

/** The file operations the corpus asks for; the Expo adapter is mechanical. */
export type CorpusFileStore = {
  /** Opens the SDK's directory picker; null when it is cancelled. */
  pickFolder(): Promise<CorpusFolder | null>;
  /** The names already in the folder, for continuing the WAV numbering. */
  listNames(folder: CorpusFolder): string[];
  /** Creates one empty WAV in the folder and answers its URI. */
  createFile(folder: CorpusFolder, fileName: string): Promise<string>;
  /** Appends one manifest line to the folder's manifest. */
  appendEntry(folder: CorpusFolder, entry: CorpusEntry): Promise<void>;
  /** Writes one settled Transcript as JSON in the folder under this name. */
  writeTranscript(folder: CorpusFolder, fileName: string, transcript: Transcript): Promise<void>;
  /** Deletes one file by URI when it exists. */
  deleteFile(path: string): Promise<void>;
};

const WAV_FILE_NAME = /^corpus-(\d+)\.wav$/;
const WAV_FILE_DIGITS = 3;

/** `corpus-001.wav`, continuing after the highest number the folder holds. */
export function nextCorpusFileName(names: readonly string[]): string {
  const last = names.reduce((highest, name) => {
    const match = WAV_FILE_NAME.exec(name);

    return match ? Math.max(highest, Number(match[1])) : highest;
  }, 0);

  return `corpus-${String(last + 1).padStart(WAV_FILE_DIGITS, "0")}.wav`;
}

/** The settled Transcript's JSON beside the WAV: `corpus-001.wav`'s is `corpus-001.json`. */
export function transcriptFileName(wavFileName: string): string {
  return wavFileName.replace(/\.wav$/i, ".json");
}

/**
 * The A7 corpus: one WAV per Dictation, the settled Transcript's JSON beside
 * it, and one manifest line pairing each WAV with the text the developer
 * typed as its expectation. The folder is the one the Owner picked; no folder
 * means the diagnostics strip never calls this, so WAV mode stays off.
 */
export function createCorpusWriter(store: CorpusFileStore): CorpusWriter {
  return {
    pickFolder: () => store.pickFolder(),

    async createRecording(folder) {
      const fileName = nextCorpusFileName(store.listNames(folder));
      const path = await store.createFile(folder, fileName);

      return { folder, path, fileName };
    },

    async record(recording, text, transcript) {
      await store.writeTranscript(
        recording.folder,
        transcriptFileName(recording.fileName),
        transcript,
      );
      await store.appendEntry(recording.folder, { audio: recording.fileName, text });
    },

    async discard(recording) {
      await store.deleteFile(recording.path);
    },
  };
}
