import { DownloadTask, type DownloadPauseState } from "expo-file-system";
import { Platform } from "react-native";
import type { VoiceDelivery } from "./contracts";
import {
  SPEECH_MODEL_MANIFEST,
  type SpeechModelFile,
  type SpeechModelManifest,
} from "./model-manifest";
import {
  createVoiceDelivery,
  type VoiceDownloadResume,
  type VoiceFileStore,
} from "./voice-delivery";
import { VOICE_MODELS_DIRECTORY, VOICE_RESUME_FILE, voiceModelFile } from "./voice-model-files";

/** Resumable tokens keyed by the manifest's file name; no screen reads them. */
type ResumeTokens = Record<string, string>;

/** A token may be written at most this often while bytes land. */
const TOKEN_INTERVAL_MS = 1_000;

function ensureModelsDirectory(): void {
  VOICE_MODELS_DIRECTORY.create({ idempotent: true, intermediates: true });
}

function readTokens(): ResumeTokens {
  try {
    if (!VOICE_RESUME_FILE.exists) return {};

    const parsed: unknown = JSON.parse(VOICE_RESUME_FILE.textSync());
    if (typeof parsed !== "object" || parsed === null) return {};

    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    );
  } catch {
    // A torn write is the same as no token: the partial file's size resumes it.
    return {};
  }
}

function writeToken(fileName: string, resumeData: string | null): void {
  const tokens = readTokens();

  if (resumeData === null) delete tokens[fileName];
  else tokens[fileName] = resumeData;

  ensureModelsDirectory();

  if (Object.keys(tokens).length === 0) {
    if (VOICE_RESUME_FILE.exists) VOICE_RESUME_FILE.delete();
    return;
  }

  VOICE_RESUME_FILE.writeSync(JSON.stringify(tokens));
}

function sizeOf(fileName: string): number | null {
  const file = voiceModelFile(fileName);

  return file.exists ? file.size : null;
}

/**
 * The token for a file: the saved one, or on Android the partial file's byte
 * offset. Android's `savable()` resume data is exactly that offset, so a token
 * survives even when the JS runtime did not get to save one before the process
 * ended. iOS keeps no such token; its resume data is opaque.
 */
function readResume(fileName: string): VoiceDownloadResume | null {
  const saved = readTokens()[fileName];
  if (saved !== undefined) return { fileName, resumeData: saved };

  if (Platform.OS !== "android") return null;

  const size = sizeOf(fileName);

  return size !== null && size > 0 ? { fileName, resumeData: String(size) } : null;
}

function downloadOptions(
  file: SpeechModelFile,
  onBytes: (bytes: number) => void,
): { onProgress: (progress: { bytesWritten: number }) => void } {
  let savedAt = 0;

  return {
    onProgress({ bytesWritten }) {
      onBytes(bytesWritten);

      const now = Date.now();
      if (now - savedAt < TOKEN_INTERVAL_MS) return;

      savedAt = now;
      // The destination's on-disk length, not `bytesWritten`: the native write
      // may lag its counter, and a too-high resume offset corrupts the file.
      const size = sizeOf(file.fileName);
      if (Platform.OS === "android" && size !== null && size > 0) {
        writeToken(file.fileName, String(size));
      }
    },
  };
}

/**
 * The app adapter for the Voice Feature delivery: the SDK's resumable download
 * task against the document directory, expo-file-system's SHA-256, and the
 * token file beside the models. Mechanical; the outcomes are the delivery
 * rule's, in `voice-delivery.ts`.
 */
function createExpoVoiceFileStore(): VoiceFileStore {
  return {
    size: sizeOf,

    readResume,

    writeResume(fileName, resume) {
      writeToken(fileName, resume?.resumeData ?? null);
    },

    async download(file, resume, onBytes) {
      ensureModelsDirectory();

      const destination = voiceModelFile(file.fileName);
      const options = downloadOptions(file, onBytes);

      try {
        if (resume === null) {
          if (destination.exists) destination.delete();
          await new DownloadTask(file.url, destination, options).downloadAsync();
          return;
        }

        const state: DownloadPauseState = {
          url: file.url,
          fileUri: destination.uri,
          isDirectory: false,
          resumeData: resume.resumeData,
        };

        await DownloadTask.fromSavable(state, options).resumeAsync();
      } catch (caught) {
        // Keep whatever landed; the next attempt resumes from its length.
        const size = sizeOf(file.fileName);
        if (Platform.OS === "android" && size !== null && size > 0) {
          writeToken(file.fileName, String(size));
        }

        throw caught;
      }
    },

    digest(fileName) {
      return voiceModelFile(fileName).digest("SHA-256");
    },

    delete(fileName) {
      const file = voiceModelFile(fileName);

      if (file.exists) file.delete();
    },
  };
}

/** The real Voice Feature delivery the app root injects, over the app's manifest. */
export function createExpoVoiceDelivery(
  manifest: SpeechModelManifest = SPEECH_MODEL_MANIFEST,
): VoiceDelivery {
  return createVoiceDelivery(createExpoVoiceFileStore(), manifest);
}
