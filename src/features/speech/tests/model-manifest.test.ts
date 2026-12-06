import {
  SPEECH_MODEL_FILES,
  SPEECH_MODEL_TOTAL_BYTES,
  SPEECH_MODEL_TOTAL_LABEL,
} from "../lib/model-manifest";

const WHISPER_REVISION = "5359861c739e955e79d9a303bcbc70fb988958b1";
const VAD_REVISION = "9ffd54a1e1ee413ddf265af9913beaf518d1639b";

describe("the speech model manifest", () => {
  test("names both files with their published size, hash, and pinned URL", () => {
    expect(SPEECH_MODEL_FILES).toEqual([
      {
        fileName: "ggml-base.en-q8_0.bin",
        bytes: 81_781_811,
        sha256: "a4d4a0768075e13cfd7e19df3ae2dbc4a68d37d36a7dad45e8410c9a34f8c87e",
        url: `https://huggingface.co/ggerganov/whisper.cpp/resolve/${WHISPER_REVISION}/ggml-base.en-q8_0.bin`,
      },
      {
        fileName: "ggml-silero-v6.2.0.bin",
        bytes: 885_098,
        sha256: "2aa269b785eeb53a82983a20501ddf7c1d9c48e33ab63a41391ac6c9f7fb6987",
        url: `https://huggingface.co/ggml-org/whisper-vad/resolve/${VAD_REVISION}/ggml-silero-v6.2.0.bin`,
      },
    ]);
  });

  test("the total is both files' bytes, shown as 82.7 MB", () => {
    expect(SPEECH_MODEL_TOTAL_BYTES).toBe(82_666_909);
    expect(SPEECH_MODEL_TOTAL_LABEL).toBe("82.7 MB");
  });
});
