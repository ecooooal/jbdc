/**
 * Extraction — the driver-free half below the frozen Transcript seam. It owns
 * the FieldDef, Candidates, and ExtractError contracts, the domain normalizer,
 * the deterministic rules pass, the LLM extractor over its runtime port, and
 * the LLM benchmark's pure rules: the schema the extractor ships, the prompt
 * that restates it, the run a measurement answers, and the one structured line
 * it reports. It knows nothing of the
 * Design form: the pipeline assembles the field list and is the only code that
 * imports both this package and speech. llama.rn enters only at this package's
 * expo seam (`expo.ts`), which the pipeline composes.
 */
export { BENCHMARK_GENERATION_CAP } from "./lib/benchmark";
export type { BenchmarkRun, LlmBenchmark } from "./lib/benchmark";
export { formatBenchmarkRun } from "./lib/benchmark";
export type { Candidates, ExtractError, FieldDef } from "./lib/contracts";
export { runDeterministicPass } from "./lib/deterministic-pass";
export { llmBudgetFromBenchmark, READABLE_COMPLETION_BUDGET_MS } from "./lib/llm-extractor";
export type { ExtractOutcome, LlmBudget, LlmExtractor } from "./lib/llm-extractor";
export { normalizeCandidates } from "./lib/normalizer";
