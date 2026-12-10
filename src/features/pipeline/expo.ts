import { createExpoLlmBenchmark } from "@/features/extraction/expo";
import { voiceModelFile } from "@/features/speech/expo";
import { createVoiceFeatureBenchmark, type VoiceFeatureBenchmark } from "./lib/benchmark";
import { VOICE_FEATURE_MANIFEST } from "./lib/model-manifest";

/**
 * Pipeline — Expo entry. The app root builds the one real Voice Feature
 * benchmark from here: the extraction stack's model file out of the composed
 * manifest, resolved in the speech delivery's directory, measured through the
 * extraction package's Expo seam.
 */
export function createExpoVoiceFeatureBenchmark(): VoiceFeatureBenchmark {
  // The manifest's last entry is the extraction stack's GGUF, in download order.
  const extractionFile = VOICE_FEATURE_MANIFEST.files[VOICE_FEATURE_MANIFEST.files.length - 1];

  if (!extractionFile) {
    throw new Error("The Voice Feature manifest has no extraction model file.");
  }

  // The speech package's own file helper owns the delivery directory; the
  // file names are the manifest's.
  const modelPath = voiceModelFile(extractionFile.fileName).uri;

  return createVoiceFeatureBenchmark(createExpoLlmBenchmark(modelPath));
}
