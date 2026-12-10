import { createContext, type PropsWithChildren } from "react";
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
