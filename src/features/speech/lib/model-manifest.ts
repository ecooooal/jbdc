/**
 * The Voice Feature's files. The names, sizes, hashes, and URLs are the
 * published Hugging Face content, and both URLs pin a commit revision because
 * `main` is not stable. The interface never shows any of this: sizes and names
 * live here, and the screen says only "Voice Feature" and "44.5 MB".
 */

/** The published whisper.cpp revision that holds `ggml-tiny.en-q8_0.bin`. */
const WHISPER_CPP_REVISION = "5359861c739e955e79d9a303bcbc70fb988958b1";
/** The published whisper-vad revision that holds `ggml-silero-v6.2.0.bin`. */
const WHISPER_VAD_REVISION = "9ffd54a1e1ee413ddf265af9913beaf518d1639b";

export type SpeechModelFile = {
  /** The file's name on disk and inside the manifest; no screen shows it. */
  fileName: string;
  bytes: number;
  sha256: string;
  /** The pinned download URL. */
  url: string;
};

export const SPEECH_MODEL_FILES: readonly SpeechModelFile[] = [
  {
    fileName: "ggml-tiny.en-q8_0.bin",
    bytes: 43_550_795,
    sha256: "968fd6b666c286f956ae34e5365d44ced7413c287a0b54b4b287d758babf96c7",
    url: `https://huggingface.co/ggerganov/whisper.cpp/resolve/${WHISPER_CPP_REVISION}/ggml-tiny.en-q8_0.bin`,
  },
  {
    fileName: "ggml-silero-v6.2.0.bin",
    bytes: 885_098,
    sha256: "b65ad872758ea4ac85ec18aa132b384d91804f52799c70edc80f8fdb0420e1a5",
    url: `https://huggingface.co/ggml-org/whisper-vad/resolve/${WHISPER_VAD_REVISION}/ggml-silero-v6.2.0.bin`,
  },
];

/** Both published files together, as the bytes the download reports against. */
export const SPEECH_MODEL_TOTAL_BYTES = SPEECH_MODEL_FILES.reduce(
  (total, file) => total + file.bytes,
  0,
);

/** The one label the Owner sees; the Voice Feature screen never divides bytes. */
export const SPEECH_MODEL_TOTAL_LABEL = "44.5 MB";
