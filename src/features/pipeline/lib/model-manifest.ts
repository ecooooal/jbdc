/**
 * The Voice Feature's one model manifest. The pipeline is the only package
 * that imports both stacks, so it is the manifest's home: the speech stack's
 * two files composed with the extraction stack's Qwen file, in download order.
 * The delivery rule fetches them as one feature, and a file already present and
 * verified counts as a completed entry. The Qwen source, revision, size, and
 * checksum are pinned exactly; no other quant is substituted.
 */

import { SPEECH_MODEL_FILES, type SpeechModelManifest } from "@/features/speech";

/** The published bartowski revision that holds the Qwen GGUF file. */
const QWEN_REVISION = "f36b1ea49a332ede8fe5f389bbf5b3575ef71f48";

/** The One Voice Feature download: both stacks' files and their published total. */
export const VOICE_FEATURE_MANIFEST: SpeechModelManifest = {
  // 662,282,749 bytes is about 662 MB; the screen shows this one label, never a division.
  totalLabel: "662 MB",
  files: [
    ...SPEECH_MODEL_FILES,
    {
      fileName: "Qwen_Qwen3.5-0.8B-Q4_K_M.gguf",
      bytes: 579_615_840,
      sha256: "2fe2572a6d762e51d88c6a90c1b77c0636d04122460c62e8b6e27894ff2bee70",
      url: `https://huggingface.co/bartowski/Qwen_Qwen3.5-0.8B-GGUF/resolve/${QWEN_REVISION}/Qwen_Qwen3.5-0.8B-Q4_K_M.gguf`,
    },
  ],
};
