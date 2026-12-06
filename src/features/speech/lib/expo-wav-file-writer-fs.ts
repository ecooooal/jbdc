import { File } from "expo-file-system";
import { createWavFileWriterFs } from "./wav-file-writer-fs";

/**
 * The WAV writer over the app's file system: expo-file-system's File, never
 * react-native-fs. The file the writer receives is one the corpus created in
 * the picked folder, so both a regular directory and Android's SAF content
 * URI are already writable. Device-only: no CI test imports this file.
 */
export function createExpoWavFileWriterFs() {
  return createWavFileWriterFs((path) => new File(path));
}
