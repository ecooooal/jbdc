import { Directory, File } from "expo-file-system";
import type { CorpusFolder, CorpusWriter } from "./contracts";
import { createCorpusWriter, type CorpusFileStore } from "./corpus-writer";

/** The one manifest in the picked folder; one JSON line per corpus WAV. */
export const CORPUS_MANIFEST_FILE_NAME = "manifest.jsonl";

const WAV_MIME_TYPE = "audio/wav";
const MANIFEST_MIME_TYPE = "text/plain";
const TRANSCRIPT_MIME_TYPE = "application/json";

function folderDirectory(folder: CorpusFolder): Directory {
  return new Directory(folder.uri);
}

/** The folder's manifest, created on the first settled Dictation. */
function manifestIn(directory: Directory): File {
  const existing = directory
    .list()
    .find(
      (entry): entry is File => entry instanceof File && entry.name === CORPUS_MANIFEST_FILE_NAME,
    );

  return existing ?? directory.createFile(CORPUS_MANIFEST_FILE_NAME, MANIFEST_MIME_TYPE);
}

/** The named JSON file in a picked folder, created on first use. */
function jsonIn(directory: Directory, fileName: string): File {
  const existing = directory
    .list()
    .find((entry): entry is File => entry instanceof File && entry.name === fileName);

  return existing ?? directory.createFile(fileName, TRANSCRIPT_MIME_TYPE);
}

/**
 * The A7 corpus over expo-file-system: the SDK's directory picker, a WAV
 * created in the picked folder (which may be an Android SAF content URI), the
 * settled Transcript's JSON written beside it, and one appended JSON line per
 * settled WAV. Mechanical; the pairing is the corpus writer's rule.
 * Device-only: no CI test imports this file.
 */
function createExpoCorpusFileStore(): CorpusFileStore {
  return {
    async pickFolder() {
      try {
        const directory = await Directory.pickDirectoryAsync();

        return { uri: directory.uri, name: directory.name };
      } catch {
        // Android rejects on cancel and iOS may too; both mean no folder.
        return null;
      }
    },

    listNames(folder) {
      try {
        return folderDirectory(folder)
          .list()
          .map((entry) => entry.name);
      } catch {
        // A folder the app can no longer read is the same as an empty one:
        // the first WAV is corpus-001 and createFile reports the failure.
        return [];
      }
    },

    async createFile(folder, fileName) {
      return folderDirectory(folder).createFile(fileName, WAV_MIME_TYPE).uri;
    },

    async appendEntry(folder, entry) {
      const manifest = manifestIn(folderDirectory(folder));

      await manifest.write(`${JSON.stringify(entry)}\n`, { append: true });
    },

    async writeTranscript(folder, fileName, transcript) {
      // The settled Transcript's JSON beside the WAV.
      const transcriptJson = jsonIn(folderDirectory(folder), fileName);

      await transcriptJson.write(JSON.stringify(transcript));
    },

    async deleteFile(path) {
      const file = new File(path);

      if (file.exists) file.delete();
    },
  };
}

/** The app's A7 corpus writer: the SDK directory picker and expo-file-system. */
export function createExpoCorpusWriter(): CorpusWriter {
  return createCorpusWriter(createExpoCorpusFileStore());
}
