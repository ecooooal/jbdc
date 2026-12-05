import { SttError } from "../lib/contracts";
import { SPEECH_MODEL_FILES, SPEECH_MODEL_TOTAL_BYTES } from "../lib/model-manifest";
import {
  createVoiceDelivery,
  type VoiceDownloadResume,
  type VoiceFileStore,
} from "../lib/voice-delivery";

const [WHISPER, VAD] = SPEECH_MODEL_FILES;

type StoreOptions = {
  sizes?: Record<string, number>;
  resumes?: Record<string, string>;
  digests?: Record<string, string>;
  download?: (
    file: (typeof SPEECH_MODEL_FILES)[number],
    resume: VoiceDownloadResume | null,
    onBytes: (bytes: number) => void,
  ) => Promise<void>;
};

function fakeStore(options: StoreOptions = {}) {
  const sizes = new Map(Object.entries(options.sizes ?? {}));
  const resumes = new Map(Object.entries(options.resumes ?? {}));
  const digests = new Map(
    Object.entries(
      options.digests ?? {
        [WHISPER.fileName]: WHISPER.sha256,
        [VAD.fileName]: VAD.sha256,
      },
    ),
  );
  const deleted: string[] = [];
  const downloads: { fileName: string; resume: VoiceDownloadResume | null }[] = [];

  const store: VoiceFileStore = {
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

  return { store, sizes, resumes, deleted, downloads };
}

describe("the Voice Feature delivery", () => {
  test("read answers ready only when both files hold their published bytes", async () => {
    const complete = fakeStore({
      sizes: { [WHISPER.fileName]: WHISPER.bytes, [VAD.fileName]: VAD.bytes },
    });
    const partial = fakeStore({ sizes: { [WHISPER.fileName]: 12_400_000 } });

    await expect(createVoiceDelivery(complete.store).read()).resolves.toEqual({ status: "ready" });
    await expect(createVoiceDelivery(partial.store).read()).resolves.toEqual({
      status: "not-downloaded",
      resumableBytes: 12_400_000,
    });
  });

  test("download reports aggregate bytes and clears each file's token as it lands", async () => {
    const { store, resumes } = fakeStore({
      resumes: { [WHISPER.fileName]: "1234" },
    });
    const reported: number[] = [];

    await createVoiceDelivery(store).download((bytes) => reported.push(bytes));

    expect(reported).toEqual([WHISPER.bytes, SPEECH_MODEL_TOTAL_BYTES]);
    expect(resumes.size).toBe(0);
  });

  test("download resumes a partial file from the token kept beside the models", async () => {
    const { store, downloads } = fakeStore({
      sizes: { [WHISPER.fileName]: 12_400_000 },
      resumes: { [WHISPER.fileName]: "12400000" },
    });

    await createVoiceDelivery(store).download(() => {});

    expect(downloads[0]).toEqual({
      fileName: WHISPER.fileName,
      resume: { fileName: WHISPER.fileName, resumeData: "12400000" },
    });
  });

  test("a stopped download is a model-stage error with nothing verified", async () => {
    const { store } = fakeStore({
      download: async () => {
        throw new Error("offline");
      },
    });

    const attempt = createVoiceDelivery(store).download(() => {});

    await expect(attempt).rejects.toBeInstanceOf(SttError);
    await expect(attempt).rejects.toMatchObject({ stage: "model" });
  });

  test("a download that resolves without the file on disk is stopped and keeps its token", async () => {
    const { store, resumes } = fakeStore({
      resumes: { [WHISPER.fileName]: "12400000" },
      download: async (file, _resume, onBytes) => {
        onBytes(file.bytes);
      },
    });

    const attempt = createVoiceDelivery(store).download(() => {});

    await expect(attempt).rejects.toBeInstanceOf(SttError);
    await expect(attempt).rejects.toMatchObject({ stage: "model" });
    expect(resumes.get(WHISPER.fileName)).toBe("12400000");
  });

  test("verify checks each file's SHA-256 and deletes the file that disagrees", async () => {
    const { store, deleted, resumes } = fakeStore({
      sizes: { [WHISPER.fileName]: WHISPER.bytes, [VAD.fileName]: VAD.bytes },
      resumes: { [VAD.fileName]: "885098" },
      digests: { [WHISPER.fileName]: WHISPER.sha256, [VAD.fileName]: "not-the-hash" },
    });

    const checking = createVoiceDelivery(store).verify();

    await expect(checking).rejects.toMatchObject({ stage: "model" });
    expect(deleted).toEqual([VAD.fileName]);
    expect(resumes.has(VAD.fileName)).toBe(false);
  });

  test("verify refuses a file that is missing or short", async () => {
    const { store } = fakeStore({ sizes: { [WHISPER.fileName]: WHISPER.bytes - 1 } });
    const checking = createVoiceDelivery(store).verify();

    await expect(checking).rejects.toMatchObject({ stage: "model" });
  });

  test("delete removes both files and the tokens beside them", async () => {
    const { store, deleted, resumes } = fakeStore({
      sizes: { [WHISPER.fileName]: WHISPER.bytes, [VAD.fileName]: VAD.bytes },
      resumes: { [WHISPER.fileName]: "1", [VAD.fileName]: "2" },
    });
    const delivery = createVoiceDelivery(store);

    await delivery.delete();

    expect(deleted).toEqual([WHISPER.fileName, VAD.fileName]);
    expect(resumes.size).toBe(0);
    await expect(delivery.read()).resolves.toEqual({ status: "not-downloaded", resumableBytes: 0 });
  });
});
