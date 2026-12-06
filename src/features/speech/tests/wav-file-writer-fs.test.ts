import { createWavFileWriterFs, type WavOutputFile } from "../lib/wav-file-writer-fs";

/** One file the adapter opened, remembering how the writer asked for it. */
class MemoryFile implements WavOutputFile {
  present = true;
  deleted = false;
  writes: { content: string; encoding?: "utf8" | "base64"; append?: boolean }[] = [];

  get exists(): boolean {
    return this.present;
  }

  async write(
    content: string,
    options?: { encoding?: "utf8" | "base64"; append?: boolean },
  ): Promise<void> {
    this.writes.push({ content, ...options });
  }

  async text(): Promise<string> {
    return "plain";
  }

  async base64(): Promise<string> {
    return "cGxhaW4=";
  }

  delete(): void {
    this.present = false;
    this.deleted = true;
  }
}

function adapterFor(file: MemoryFile) {
  const opened: string[] = [];

  return {
    opened,
    fs: createWavFileWriterFs((path) => {
      opened.push(path);

      return file;
    }),
  };
}

describe("the WAV writer's file-system adapter", () => {
  test("the initial header is written as base64 to the recording's file", async () => {
    const file = new MemoryFile();
    const { fs, opened } = adapterFor(file);

    await fs.writeFile("/corpus/corpus-001.wav", "UklGRg==", "base64");

    expect(opened).toEqual(["/corpus/corpus-001.wav"]);
    expect(file.writes).toEqual([{ content: "UklGRg==", encoding: "base64" }]);
  });

  test("audio chunks append as base64 instead of replacing the WAV", async () => {
    const file = new MemoryFile();
    const { fs } = adapterFor(file);

    await fs.appendFile("/corpus/corpus-001.wav", "AAAA", "base64");

    expect(file.writes).toEqual([{ content: "AAAA", encoding: "base64", append: true }]);
  });

  test("finalizing reads the whole file back as base64", async () => {
    const file = new MemoryFile();
    const { fs } = adapterFor(file);

    await expect(fs.readFile("/corpus/corpus-001.wav", "base64")).resolves.toBe("cGxhaW4=");
  });

  test("existence is read from the file and a discard deletes it", async () => {
    const file = new MemoryFile();
    const { fs } = adapterFor(file);

    await expect(fs.exists("/corpus/corpus-001.wav")).resolves.toBe(true);

    await fs.unlink("/corpus/corpus-001.wav");

    expect(file.deleted).toBe(true);
    await expect(fs.exists("/corpus/corpus-001.wav")).resolves.toBe(false);
  });
});
