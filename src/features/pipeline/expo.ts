import { createExpoLlmBenchmark, createExpoLlmExtractor } from "@/features/extraction/expo";
import { voiceModelFile } from "@/features/speech/expo";
import {
  VOICE_FEATURE_EXTRACTION_BUDGET,
  createVoiceFeatureBenchmark,
  type VoiceFeatureBenchmark,
} from "./lib/benchmark";
import { VOICE_FEATURE_MANIFEST } from "./lib/model-manifest";

/**
 * Pipeline — Expo entry. The app root builds the one real Voice Feature
 * benchmark from here: the extraction stack's model file out of the composed
 * manifest, resolved in the speech delivery's directory, measured through the
 * extraction package's Expo seam.
 */
/** The extraction stack's model file, resolved in the speech delivery's directory. */
function extractionModelPath(): string {
  // The manifest's last entry is the extraction stack's GGUF, in download order.
  const extractionFile = VOICE_FEATURE_MANIFEST.files[VOICE_FEATURE_MANIFEST.files.length - 1];

  if (!extractionFile) {
    throw new Error("The Voice Feature manifest has no extraction model file.");
  }

  // The speech package's own file helper owns the delivery directory; the
  // file names are the manifest's.
  return voiceModelFile(extractionFile.fileName).uri;
}

export function createExpoVoiceFeatureBenchmark(): VoiceFeatureBenchmark {
  return createVoiceFeatureBenchmark(createExpoLlmBenchmark(extractionModelPath()));
}

/**
 * The app's extractor, beside the benchmark: the same manifest-resolved model
 * file under the shipping extraction budget. The context loads on first use
 * and stays resident until released; which lifecycle the memory gate chooses
 * is measured on device, not here.
 */
export function createExpoVoiceFeatureExtractor() {
  return createExpoLlmExtractor(extractionModelPath(), VOICE_FEATURE_EXTRACTION_BUDGET);
}
