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
        fileName: "ggml-tiny.en-q8_0.bin",
        bytes: 43_550_795,
        sha256: "968fd6b666c286f956ae34e5365d44ced7413c287a0b54b4b287d758babf96c7",
        url: `https://huggingface.co/ggerganov/whisper.cpp/resolve/${WHISPER_REVISION}/ggml-tiny.en-q8_0.bin`,
      },
      {
        fileName: "ggml-silero-v6.2.0.bin",
        bytes: 885_098,
        sha256: "b65ad872758ea4ac85ec18aa132b384d91804f52799c70edc80f8fdb0420e1a5",
        url: `https://huggingface.co/ggml-org/whisper-vad/resolve/${VAD_REVISION}/ggml-silero-v6.2.0.bin`,
      },
    ]);
  });

  test("the total is both files' bytes, shown as 44.5 MB", () => {
    expect(SPEECH_MODEL_TOTAL_BYTES).toBe(44_435_893);
    expect(SPEECH_MODEL_TOTAL_LABEL).toBe("44.5 MB");
  });
});
