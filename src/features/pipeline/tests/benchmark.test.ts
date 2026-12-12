import {
  COMPLETION_DEADLINE_MS,
  DEFAULT_LLM_BUDGET,
  llmBudgetFromBenchmark,
  type BenchmarkRun,
} from "@/features/extraction";
import {
  createVoiceFeatureBenchmark,
  initialLlmFields,
  VOICE_FEATURE_EXTRACTION_BUDGET,
} from "../lib/benchmark";

describe("initialLlmFields", () => {
  it("assembles the initial three short fields from the form's own definitions", () => {
    expect(initialLlmFields()).toEqual([
      {
        key: "silhouette",
        label: "Silhouette",
        kind: "line",
        authority: "llm",
        hint: "Overall clothing shape",
      },
      {
        key: "neckline",
        label: "Neckline",
        kind: "line",
        authority: "llm",
        hint: "Neckline design",
      },
      {
        key: "sleeveType",
        label: "Sleeve type",
        kind: "line",
        authority: "llm",
        hint: "Sleeve construction",
      },
    ]);
  });
});

describe("VOICE_FEATURE_EXTRACTION_BUDGET", () => {
  it("is the one budget definition the benchmark probe and the shipping extractor read", () => {
    // The target device's measured table: 31.8 tok/s prefill over the shipping
    // prompt plus a transcript, and 12.9 tok/s decode; the probe's run
    // re-derives the exact budget the shipping extractor runs under.
    const run: BenchmarkRun = {
      promptTokens: 190,
      promptMs: 6_000,
      prefillTokensPerSecond: 31.8,
      predictedTokens: 41,
      predictedMs: 3_178,
      decodeTokensPerSecond: 12.9,
      context: { n_ctx: 2048, n_parallel: 1, n_gpu_layers: 0, n_threads: 4, use_mmap: true },
      completion: { enable_thinking: false, temperature: 0, top_k: 1, seed: 42 },
      fieldKeys: ["silhouette", "neckline", "sleeveType"],
      peakRssBytes: 612_000_000,
    };

    expect(VOICE_FEATURE_EXTRACTION_BUDGET).toBe(DEFAULT_LLM_BUDGET);
    expect(VOICE_FEATURE_EXTRACTION_BUDGET.budgetMs).toBe(COMPLETION_DEADLINE_MS);
    expect(llmBudgetFromBenchmark(run)).toEqual(VOICE_FEATURE_EXTRACTION_BUDGET);
  });
});

describe("createVoiceFeatureBenchmark", () => {
  it("runs the extraction benchmark over the assembled fields", async () => {
    const seen: unknown[] = [];
    const run: BenchmarkRun = {
      promptTokens: 100,
      promptMs: 500,
      prefillTokensPerSecond: 200,
      predictedTokens: 40,
      predictedMs: 2_000,
      decodeTokensPerSecond: 20,
      context: { n_ctx: 2048, n_parallel: 1, n_gpu_layers: 0, n_threads: 4, use_mmap: true },
      completion: { enable_thinking: false, temperature: 0, top_k: 1, seed: 42 },
      fieldKeys: ["silhouette", "neckline", "sleeveType"],
      peakRssBytes: 612_000_000,
    };
    const benchmark = createVoiceFeatureBenchmark({
      run: async (fields) => {
        seen.push(fields);

        return run;
      },
    });

    await expect(benchmark.run()).resolves.toBe(run);
    expect(seen).toEqual([initialLlmFields()]);
  });
});
