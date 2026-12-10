import { createContext, useContext, type PropsWithChildren } from "react";
import type { VoiceFeatureBenchmark } from "./lib/benchmark";

/**
 * Pipeline — React entry. The root injects the one Voice Feature benchmark;
 * Edit's diagnostics surface reads it from here.
 */

const VoiceFeatureBenchmarkContext = createContext<VoiceFeatureBenchmark | null>(null);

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
