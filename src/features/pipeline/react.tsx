import { createContext, useCallback, useContext, type PropsWithChildren } from "react";
import type { LlmExtractor } from "@/features/extraction";
import type { VoiceFeatureBenchmark } from "./lib/benchmark";

/**
 * Pipeline — React entry. The root injects the one Voice Feature benchmark
 * and the one extractor; Edit's diagnostics surface reads the benchmark from
 * here, and its review sheet drives the extractor through the pipeline driver.
 */

/** The injected extractor, plus the release its resident context needs where the composing seam supplies one. */
type VoiceFeatureExtractor = LlmExtractor & { release?: () => Promise<void> };

const VoiceFeatureBenchmarkContext = createContext<VoiceFeatureBenchmark | null>(null);
const VoiceFeatureExtractorContext = createContext<VoiceFeatureExtractor | null>(null);

/**
 * Injects the one benchmark into every surface. The app root composes it from
 * the manifest and the extraction Expo seam; a rendered suite may compose a
 * fake, or compose nothing at all — the diagnostics strip then offers no run.
 */
export function VoiceFeatureBenchmarkProvider({
  benchmark,
  children,
}: PropsWithChildren<{ benchmark: VoiceFeatureBenchmark }>) {
  return (
    <VoiceFeatureBenchmarkContext.Provider value={benchmark}>
      {children}
    </VoiceFeatureBenchmarkContext.Provider>
  );
}

/**
 * The composed benchmark, or null where no provider composed one — a rendered
 * suite that mounts Edit without the benchmark, where the diagnostics strip
 * simply offers no run.
 */
export function useVoiceFeatureBenchmark(): VoiceFeatureBenchmark | null {
  return useContext(VoiceFeatureBenchmarkContext);
}

/**
 * Injects the one extractor into every surface. The app root composes it from
 * the manifest and the extraction Expo seam; a rendered suite may compose a
 * fake, or compose nothing at all — Edit then keeps the Phase A dictation
 * sheet alone and no review sheet opens.
 */
export function VoiceFeatureExtractorProvider({
  extractor,
  children,
}: PropsWithChildren<{ extractor: VoiceFeatureExtractor }>) {
  return (
    <VoiceFeatureExtractorContext.Provider value={extractor}>
      {children}
    </VoiceFeatureExtractorContext.Provider>
  );
}

/** The composed extractor, or null where no provider composed one. */
export function useVoiceFeatureExtractor(): LlmExtractor | null {
  return useContext(VoiceFeatureExtractorContext);
}

/**
 * The injected extractor's release, bound to the one extractor the provider
 * composed: releasing it frees the extraction model file before a delete
 * removes it. Where no provider composed an extractor, or the composed one
 * carries no release, the bound release is a no-op.
 */
export function useReleaseVoiceFeatureExtractor(): () => Promise<void> {
  const extractor = useContext(VoiceFeatureExtractorContext);

  return useCallback(async () => {
    await extractor?.release?.();
  }, [extractor]);
}
