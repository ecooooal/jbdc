import type { CorpusEntry, CorpusFolder, Transcript } from "../lib/contracts";
import { createCorpusWriter, type CorpusFileStore } from "../lib/corpus-writer";

const FOLDER: CorpusFolder = { uri: "file:///storage/corpus", name: "corpus" };

const TRANSCRIPT: Transcript = {
  text: "Bias cut in silk",
  segments: [{ text: "Bias cut in silk", t0: 0, t1: 240, sliceIndex: 0 }],
  language: "en",
  audioMs: 2_400,
  finalizeMs: 310,
};

/** An in-memory export folder: names, the manifest lines, and what was deleted. */
class MemoryCorpus implements CorpusFileStore {
  names = ["manifest.jsonl"];
  entries: CorpusEntry[] = [];
  transcripts: { fileName: string; transcript: Transcript }[] = [];
  deleted: string[] = [];
  answer: CorpusFolder | null = FOLDER;

  async pickFolder(): Promise<CorpusFolder | null> {
    return this.answer;
  }

  listNames(): string[] {
    return [...this.names];
  }

  async createFile(folder: CorpusFolder, fileName: string): Promise<string> {
    this.names.push(fileName);

    return `${folder.uri}/${fileName}`;
  }

  async appendEntry(_folder: CorpusFolder, entry: CorpusEntry): Promise<void> {
    this.entries.push(entry);
  }

  async writeTranscript(
    _folder: CorpusFolder,
    fileName: string,
    transcript: Transcript,
  ): Promise<void> {
    this.transcripts.push({ fileName, transcript });
  }

  async deleteFile(path: string): Promise<void> {
    this.deleted.push(path);
  }
}

function corpusOver(store: MemoryCorpus) {
  return createCorpusWriter(store);
}

describe("the A7 corpus writer", () => {
  test("the first WAV is corpus-001 and the folder's last number decides the next", async () => {
    const folder = new MemoryCorpus();

    await expect(corpusOver(folder).createRecording(FOLDER)).resolves.toEqual({
      folder: FOLDER,
      path: "file:///storage/corpus/corpus-001.wav",
      fileName: "corpus-001.wav",
    });

    folder.names.push("corpus-007.wav", "notes.txt");

    await expect(corpusOver(folder).createRecording(FOLDER)).resolves.toEqual({
      folder: FOLDER,
      path: "file:///storage/corpus/corpus-008.wav",
      fileName: "corpus-008.wav",
    });
  });

  test("a settled text appends the manifest entry pairing its WAV with that text", async () => {
    const store = new MemoryCorpus();
    const corpus = corpusOver(store);
    const recording = await corpus.createRecording(FOLDER);

    await corpus.record(recording, "Bias cut in silk", TRANSCRIPT);

    expect(store.entries).toEqual([{ audio: "corpus-001.wav", text: "Bias cut in silk" }]);
  });

  test("recording writes the settled Transcript's JSON beside the WAV", async () => {
    const store = new MemoryCorpus();
    const corpus = corpusOver(store);
    const recording = await corpus.createRecording(FOLDER);

    await corpus.record(recording, "Bias cut in silk", TRANSCRIPT);

    expect(store.transcripts).toEqual([{ fileName: "corpus-001.json", transcript: TRANSCRIPT }]);
  });

  test("a run that produced no transcript deletes its WAV and writes no entry", async () => {
    const store = new MemoryCorpus();
    const corpus = corpusOver(store);
    const recording = await corpus.createRecording(FOLDER);

    await corpus.discard(recording);

    expect(store.deleted).toEqual(["file:///storage/corpus/corpus-001.wav"]);
    expect(store.entries).toEqual([]);
  });

  test("a cancelled directory pick answers no folder", async () => {
    const store = new MemoryCorpus();

    store.answer = null;

    await expect(corpusOver(store).pickFolder()).resolves.toBeNull();
  });
});
