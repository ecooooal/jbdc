/**
 * The speech stack's files. The names, sizes, hashes, and URLs are the
 * published Hugging Face content, and both URLs pin a commit revision because
 * `main` is not stable. This is the two-file manifest the speech package tests
 * against; the app's Voice Feature carries the pipeline's three-file manifest,
 * and the interface never shows any of these names.
 */

/** The published whisper.cpp revision that holds `ggml-base.en-q8_0.bin`. */
const WHISPER_CPP_REVISION = "5359861c739e955e79d9a303bcbc70fb988958b1";
/** The published whisper-vad revision that holds `ggml-silero-v6.2.0.bin`. */
const WHISPER_VAD_REVISION = "9ffd54a1e1ee413ddf265af9913beaf518d1639b";

export type SpeechModelFile = {
  /** The file's name on disk and inside the manifest; no screen shows it. */
  fileName: string;
  bytes: number;
  /** The content digest: Hugging Face's LFS `oid`, never its repository `xetHash`. */
  sha256: string;
  /** The pinned download URL. */
  url: string;
};

export const SPEECH_MODEL_FILES: readonly SpeechModelFile[] = [
  {
    fileName: "ggml-base.en-q8_0.bin",
    bytes: 81_781_811,
    sha256: "a4d4a0768075e13cfd7e19df3ae2dbc4a68d37d36a7dad45e8410c9a34f8c87e",
    url: `https://huggingface.co/ggerganov/whisper.cpp/resolve/${WHISPER_CPP_REVISION}/ggml-base.en-q8_0.bin`,
  },
  {
    fileName: "ggml-silero-v6.2.0.bin",
    bytes: 885_098,
    sha256: "2aa269b785eeb53a82983a20501ddf7c1d9c48e33ab63a41391ac6c9f7fb6987",
    url: `https://huggingface.co/ggml-org/whisper-vad/resolve/${WHISPER_VAD_REVISION}/ggml-silero-v6.2.0.bin`,
  },
];

/** Both published files together, as the bytes the download reports against. */
export const SPEECH_MODEL_TOTAL_BYTES = SPEECH_MODEL_FILES.reduce(
  (total, file) => total + file.bytes,
  0,
);

/** The one label the Owner sees; the Voice Feature screen never divides bytes. */
export const SPEECH_MODEL_TOTAL_LABEL = "82.7 MB";

/** A delivery's manifest: its files in download order and their one label. */
export type SpeechModelManifest = {
  files: readonly SpeechModelFile[];
  /** The total's one label; the screen shows it instead of dividing bytes. */
  totalLabel: string;
};

/** The speech stack's own manifest, the default for the delivery rule. */
export const SPEECH_MODEL_MANIFEST: SpeechModelManifest = {
  files: SPEECH_MODEL_FILES,
  totalLabel: SPEECH_MODEL_TOTAL_LABEL,
};
