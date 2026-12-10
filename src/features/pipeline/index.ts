/**
 * Pipeline — the one package permitted to import both stacks. It owns the
 * Voice Feature's composed model manifest, the field-list assembly, the
 * merge, the validator, and the state machine that drives the speech and
 * extraction packages together. The extraction passes know nothing of the
 * Design form; the pipeline assembles the field list they are offered.
 */
export type { BenchmarkRun } from "@/features/extraction";
export { formatBenchmarkRun } from "@/features/extraction";
export type { VoiceFeatureBenchmark } from "./lib/benchmark";
export { VOICE_FEATURE_MANIFEST } from "./lib/model-manifest";
