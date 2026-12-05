import { Directory, File, Paths } from "expo-file-system";

/**
 * The Voice Feature's files in the document directory, so a download survives
 * a relaunch and the system does not evict it from cache. The names are the
 * manifest's; no screen ever reads them.
 */
export const VOICE_MODELS_DIRECTORY = new Directory(Paths.document, "voice-feature");
export const VOICE_RESUME_FILE = new File(VOICE_MODELS_DIRECTORY, "download-resume.json");

/** A model file by the name the manifest published. */
export function voiceModelFile(fileName: string): File {
  return new File(VOICE_MODELS_DIRECTORY, fileName);
}
