import type { WavFileWriterFs } from "whisper.rn/realtime-transcription/index";

/**
 * The file operations whisper.rn's WAV writer asks for. The Expo adapter
 * opens an `expo-file-system` File; CI drives this module with an in-memory
 * file, so no test imports the file system. The WAV writer owns the header and
 * the audio; this module only translates its base64 reads and writes.
 */
export type WavOutputFile = {
  write(
    content: string,
    options?: { encoding?: "utf8" | "base64"; append?: boolean },
  ): Promise<void>;
  text(): Promise<string>;
  base64(): Promise<string>;
  readonly exists: boolean;
  delete(): void;
};

/** Opens one file by its URI; the Expo adapter returns an expo-file-system File. */
export type WavOutputFileOpener = (path: string) => WavOutputFile;

/** whisper passes an encoding name; its writer only ever uses these two. */
function encodingOf(encoding: string): "utf8" | "base64" {
  return encoding === "base64" ? "base64" : "utf8";
}

/**
 * whisper.rn's `WavFileWriterFs` over a file opener. Mechanical: the WAV
 * writer's initialize/append/finalize/cancel calls become one write, append,
 * read, exists, or delete on the opened file.
 */
export function createWavFileWriterFs(open: WavOutputFileOpener): WavFileWriterFs {
  return {
    async writeFile(filePath, data, encoding) {
      await open(filePath).write(data, { encoding: encodingOf(encoding) });
    },

    async appendFile(filePath, data, encoding) {
      await open(filePath).write(data, { encoding: encodingOf(encoding), append: true });
    },

    async readFile(filePath, encoding) {
      const file = open(filePath);

      return encodingOf(encoding) === "base64" ? file.base64() : file.text();
    },

    async exists(filePath) {
      return open(filePath).exists;
    },

    async unlink(filePath) {
      const file = open(filePath);

      if (file.exists) file.delete();
    },
  };
}
