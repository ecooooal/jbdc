import { createVoiceDelivery, SttError } from "@/features/speech";
import { createFakeVoiceStore } from "@/features/speech/testing";
import { VOICE_FEATURE_MANIFEST } from "../index";

const [WHISPER, VAD, QWEN] = VOICE_FEATURE_MANIFEST.files;
const SPEECH_BYTES = WHISPER.bytes + VAD.bytes;
const TOTAL_BYTES = SPEECH_BYTES + QWEN.bytes;

const DIGESTS = {
  [WHISPER.fileName]: WHISPER.sha256,
  [VAD.fileName]: VAD.sha256,
  [QWEN.fileName]: QWEN.sha256,
};

function delivery(store: ReturnType<typeof createFakeVoiceStore>) {
  return createVoiceDelivery(store, VOICE_FEATURE_MANIFEST);
}

describe("the Voice Feature's three-file delivery", () => {
  test("read is ready only when every manifest file holds its published bytes", async () => {
    const complete = createFakeVoiceStore({
      sizes: {
        [WHISPER.fileName]: WHISPER.bytes,
        [VAD.fileName]: VAD.bytes,
        [QWEN.fileName]: QWEN.bytes,
      },
    });
    const missingQwen = createFakeVoiceStore({
      sizes: { [WHISPER.fileName]: WHISPER.bytes, [VAD.fileName]: VAD.bytes },
    });

    await expect(delivery(complete).read()).resolves.toEqual({ status: "ready" });
    await expect(delivery(missingQwen).read()).resolves.toEqual({
      status: "not-downloaded",
      resumableBytes: SPEECH_BYTES,
    });
  });

  test("a speech-only install at published sizes resumes at the extraction model", async () => {
    const store = createFakeVoiceStore({
      sizes: { [WHISPER.fileName]: WHISPER.bytes, [VAD.fileName]: VAD.bytes },
    });
    const reported: number[] = [];

    await delivery(store).download((bytes) => reported.push(bytes));

    expect(store.downloads.map(({ fileName }) => fileName)).toEqual([QWEN.fileName]);
    expect(reported).toEqual([WHISPER.bytes, SPEECH_BYTES, TOTAL_BYTES]);
  });

  test("verify deletes a right-sized file with the wrong digest and the next download re-fetches only it", async () => {
    const store = createFakeVoiceStore({
      sizes: {
        [WHISPER.fileName]: WHISPER.bytes,
        [VAD.fileName]: VAD.bytes,
        [QWEN.fileName]: QWEN.bytes,
      },
      digests: { ...DIGESTS, [VAD.fileName]: "not-the-hash" },
    });
    const feature = delivery(store);

    await expect(feature.verify()).rejects.toMatchObject({ stage: "model" });
    expect(store.deleted).toEqual([VAD.fileName]);

    await feature.download(() => {});

    expect(store.downloads.map(({ fileName }) => fileName)).toEqual([VAD.fileName]);
  });

  test("a partial extraction file resumes from its saved token", async () => {
    const store = createFakeVoiceStore({
      sizes: {
        [WHISPER.fileName]: WHISPER.bytes,
        [VAD.fileName]: VAD.bytes,
        [QWEN.fileName]: 300_000_000,
      },
      resumes: { [QWEN.fileName]: "300000000" },
    });

    await delivery(store).download(() => {});

    expect(store.downloads).toEqual([
      {
        fileName: QWEN.fileName,
        resume: { fileName: QWEN.fileName, resumeData: "300000000" },
      },
    ]);
  });

  test("verify checks all three files and deletes the one whose checksum disagrees", async () => {
    const store = createFakeVoiceStore({
      sizes: {
        [WHISPER.fileName]: WHISPER.bytes,
        [VAD.fileName]: VAD.bytes,
        [QWEN.fileName]: QWEN.bytes,
      },
      digests: { ...DIGESTS, [QWEN.fileName]: "not-the-hash" },
    });

    const checking = delivery(store).verify();

    await expect(checking).rejects.toBeInstanceOf(SttError);
    await expect(checking).rejects.toMatchObject({ stage: "model" });
    expect(store.deleted).toEqual([QWEN.fileName]);
  });

  test("verify refuses the set while any manifest file is missing", async () => {
    const store = createFakeVoiceStore({
      sizes: { [WHISPER.fileName]: WHISPER.bytes, [VAD.fileName]: VAD.bytes },
      digests: DIGESTS,
    });

    await expect(delivery(store).verify()).rejects.toMatchObject({ stage: "model" });
  });

  test("delete removes all three files and the tokens beside them", async () => {
    const store = createFakeVoiceStore({
      sizes: {
        [WHISPER.fileName]: WHISPER.bytes,
        [VAD.fileName]: VAD.bytes,
        [QWEN.fileName]: QWEN.bytes,
      },
      resumes: {
        [WHISPER.fileName]: "1",
        [VAD.fileName]: "2",
        [QWEN.fileName]: "3",
      },
    });
    const feature = delivery(store);

    await feature.delete();

    expect(store.deleted).toEqual([WHISPER.fileName, VAD.fileName, QWEN.fileName]);
    expect(store.resumes.size).toBe(0);
    await expect(feature.read()).resolves.toEqual({ status: "not-downloaded", resumableBytes: 0 });
  });
});
