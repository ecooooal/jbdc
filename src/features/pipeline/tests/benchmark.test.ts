import { createVoiceFeatureBenchmark, initialLlmFields } from "../lib/benchmark";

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

describe("createVoiceFeatureBenchmark", () => {
  it("runs the extraction benchmark over the assembled fields", async () => {
    const seen: unknown[] = [];
    const run = {
      promptTokens: 100,
      promptMs: 500,
      prefillTokensPerSecond: 200,
      predictedTokens: 40,
      predictedMs: 2_000,
      decodeTokensPerSecond: 20,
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
