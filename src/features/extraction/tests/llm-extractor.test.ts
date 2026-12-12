import type { FieldDef } from "../lib/contracts";
import { buildExtractionSchema, type BenchmarkRun } from "../lib/benchmark";
import {
  COMPLETION_DEADLINE_MS,
  completionTruncated,
  createLlmExtractor,
  DEFAULT_LLM_BUDGET,
  llmBudgetFromBenchmark,
  type LlmBudget,
  type LlmCompletionRequest,
  type LlmCompletionResult,
  type LlmRuntime,
} from "../lib/llm-extractor";

function field(overrides: Pick<FieldDef, "key"> & Partial<FieldDef>): FieldDef {
  return { label: overrides.key, kind: "line", authority: "llm", hint: "", ...overrides };
}

const silhouette = field({
  key: "silhouette",
  label: "Silhouette",
  hint: "Overall clothing shape",
});
const neckline = field({ key: "neckline", label: "Neckline", hint: "Neckline design" });
const sleeveType = field({ key: "sleeveType", label: "Sleeve type", hint: "Sleeve construction" });
const category = field({
  key: "categoryId",
  label: "Category",
  kind: "choice",
  authority: "rule",
  options: ["Outerwear", "Dress"],
});

const FIELDS: readonly FieldDef[] = [silhouette, category, neckline, sleeveType];
const BUDGET: LlmBudget = { budgetMs: 2_000, generationCap: 40 };
const TRANSCRIPT = "A relaxed A-line coat with a wide boat neckline and dropped shoulders.";

const TIMINGS = { promptMs: 500, predictedTokens: 40, predictedMs: 2_000 };

/** A runtime answer with the measured timings every record carries. */
function answering(result: Omit<LlmCompletionResult, "timings">): LlmCompletionResult {
  return { ...result, timings: TIMINGS };
}

function fakeRuntime(result: Omit<LlmCompletionResult, "timings">): {
  runtime: LlmRuntime;
  requests: LlmCompletionRequest[];
} {
  const requests: LlmCompletionRequest[] = [];

  return {
    requests,
    runtime: {
      complete: async (request) => {
        requests.push(request);

        return answering(result);
      },
    },
  };
}

describe("createLlmExtractor", () => {
  it("emits the candidate set the model's answer mentions", async () => {
    const { runtime } = fakeRuntime({
      text: JSON.stringify({ silhouette: "Relaxed A-line", neckline: "Wide boat neck" }),
      truncated: false,
    });
    const extractor = createLlmExtractor(runtime, BUDGET);

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toMatchObject({
      candidates: { silhouette: "Relaxed A-line", neckline: "Wide boat neck" },
      error: null,
    });
  });

  it("asks the runtime for deterministic decoding under the real schema, transcript last", async () => {
    const { runtime, requests } = fakeRuntime({ text: "{}", truncated: false });
    const extractor = createLlmExtractor(runtime, BUDGET);

    await extractor.extract(TRANSCRIPT, FIELDS);

    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      enable_thinking: false,
      temperature: 0,
      top_k: 1,
      seed: 42,
      n_predict: BUDGET.generationCap,
    });
    expect(JSON.parse(requests[0].json_schema)).toEqual(buildExtractionSchema(FIELDS));

    const [system, user] = requests[0].messages;
    expect(system.role).toBe("system");
    expect(system.content).toContain("Silhouette: Overall clothing shape");
    expect(system.content).toContain("Neckline: Neckline design");
    expect(system.content).toContain("Sleeve type: Sleeve construction");
    expect(system.content.indexOf("Silhouette")).toBeLessThan(
      system.content.indexOf("Sleeve type"),
    );
    expect(system.content).not.toContain(TRANSCRIPT);
    expect(user).toEqual({ role: "user", content: TRANSCRIPT });
  });

  it("never emits a field the rules pass owns, even when the answer names one", async () => {
    const { runtime } = fakeRuntime({
      text: JSON.stringify({ categoryId: "Outerwear", silhouette: "Relaxed A-line" }),
      truncated: false,
    });
    const extractor = createLlmExtractor(runtime, BUDGET);

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toMatchObject({
      candidates: { silhouette: "Relaxed A-line" },
      error: null,
    });
  });

  it("drops an abstained field rather than emitting it as a placeholder", async () => {
    const { runtime } = fakeRuntime({
      text: JSON.stringify({
        silhouette: " none ",
        neckline: null,
        sleeveType: "Dropped shoulder",
      }),
      truncated: false,
    });
    const extractor = createLlmExtractor(runtime, BUDGET);

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toMatchObject({
      candidates: { sleeveType: "Dropped shoulder" },
      error: null,
    });
  });

  it("treats a truncated generation as a hard error, never a partial candidate set", async () => {
    const { runtime } = fakeRuntime({
      text: JSON.stringify({ silhouette: "Relaxed A-line" }),
      truncated: true,
    });
    const extractor = createLlmExtractor(runtime, BUDGET);

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toMatchObject({
      candidates: {},
      error: { stage: "generate", message: expect.any(String) },
    });
  });

  it("answers a generate error when the runtime fails", async () => {
    const runtime: LlmRuntime = {
      complete: async () => {
        throw new Error("The model stopped answering.");
      },
    };
    const extractor = createLlmExtractor(runtime, BUDGET);

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toMatchObject({
      candidates: {},
      error: { stage: "generate", message: "The model stopped answering." },
    });
  });

  it("answers a parse error for a value that is not a string", async () => {
    const { runtime } = fakeRuntime({
      text: JSON.stringify({ silhouette: 42 }),
      truncated: false,
    });
    const extractor = createLlmExtractor(runtime, BUDGET);

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toMatchObject({
      candidates: {},
      error: { stage: "parse", message: expect.any(String) },
    });
  });

  it("answers a parse error rather than a partial candidate set for unreadable text", async () => {
    const { runtime } = fakeRuntime({ text: "not json", truncated: false });
    const extractor = createLlmExtractor(runtime, BUDGET);

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toMatchObject({
      candidates: {},
      error: { stage: "parse", message: expect.any(String) },
    });
  });

  it("passes an init failure from the runtime through as its own stage", async () => {
    const runtime: LlmRuntime = {
      complete: async () => {
        throw { stage: "init", message: "The extraction model could not load." };
      },
    };
    const extractor = createLlmExtractor(runtime, BUDGET);

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toMatchObject({
      candidates: {},
      error: { stage: "init", message: "The extraction model could not load." },
    });
  });

  it("answers a timeout error when the runtime outruns the budget", async () => {
    jest.useFakeTimers();

    try {
      const runtime: LlmRuntime = { complete: () => new Promise<LlmCompletionResult>(() => {}) };
      const extractor = createLlmExtractor(runtime, BUDGET);

      const pending = extractor.extract(TRANSCRIPT, FIELDS);
      await jest.advanceTimersByTimeAsync(BUDGET.budgetMs);

      await expect(pending).resolves.toMatchObject({
        candidates: {},
        error: { stage: "timeout", message: expect.any(String) },
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it("answers candidates when the runtime's load outlasts the completion budget", async () => {
    jest.useFakeTimers();

    try {
      const runtime: LlmRuntime = {
        load: () => new Promise<void>((resolve) => setTimeout(resolve, BUDGET.budgetMs * 2)),
        complete: async () =>
          answering({ text: JSON.stringify({ silhouette: "Relaxed A-line" }), truncated: false }),
      };
      const extractor = createLlmExtractor(runtime, BUDGET);
      const pending = extractor.extract(TRANSCRIPT, FIELDS);

      // The load takes twice the deadline; only then does the completion's
      // clock start, and the completion itself lands inside it.
      await jest.advanceTimersByTimeAsync(BUDGET.budgetMs * 2);

      await expect(pending).resolves.toMatchObject({
        promptMs: 500,
        candidates: { silhouette: "Relaxed A-line" },
        error: null,
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it("names an init-stage failure when the load fails, without starting the deadline", async () => {
    const runtime: LlmRuntime = {
      load: async () => {
        throw { stage: "init", message: "The extraction model could not load." };
      },
      complete: async () => answering({ text: "{}", truncated: false }),
    };
    const extractor = createLlmExtractor(runtime, BUDGET);

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toMatchObject({
      candidates: {},
      error: { stage: "init", message: "The extraction model could not load." },
    });
  });

  it("never asks the runtime when the budget affords no tokens", async () => {
    const { runtime, requests } = fakeRuntime({ text: "{}", truncated: false });
    const extractor = createLlmExtractor(runtime, { budgetMs: 2_000, generationCap: 0 });

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toMatchObject({
      candidates: {},
      error: { stage: "timeout", message: expect.any(String) },
    });
    expect(requests).toEqual([]);
  });
});

describe("completionTruncated", () => {
  type StopFlags = Parameters<typeof completionTruncated>[0];

  const CLEAR: StopFlags = { truncated: false, stopped_limit: 0, context_full: false };

  function extractorFor(result: StopFlags, budget: LlmBudget = BUDGET) {
    const runtime: LlmRuntime = {
      complete: async () =>
        answering({
          text: JSON.stringify({ silhouette: "Relaxed A-line" }),
          truncated: completionTruncated(result),
        }),
    };

    return createLlmExtractor(runtime, budget);
  }

  it.each([
    ["stopped_limit alone", { ...CLEAR, stopped_limit: 1 }],
    ["context_full alone", { ...CLEAR, context_full: true }],
    ["truncated alone", { ...CLEAR, truncated: true }],
  ] as const)(
    "answers a generate error with no candidates when %s is set",
    async (_label, flags) => {
      expect(completionTruncated(flags)).toBe(true);

      await expect(extractorFor(flags).extract(TRANSCRIPT, FIELDS)).resolves.toMatchObject({
        candidates: {},
        error: { stage: "generate", message: expect.any(String) },
      });
    },
  );

  it("answers candidates when every stop flag is clear", async () => {
    expect(completionTruncated(CLEAR)).toBe(false);

    await expect(extractorFor(CLEAR).extract(TRANSCRIPT, FIELDS)).resolves.toMatchObject({
      candidates: { silhouette: "Relaxed A-line" },
      error: null,
    });
  });

  it("answers a full run record under the shipped deadline when every stop flag is clear", async () => {
    jest.useFakeTimers();

    try {
      const run = await extractorFor(CLEAR, DEFAULT_LLM_BUDGET).extract(TRANSCRIPT, FIELDS);

      expect(run.candidates).toEqual({ silhouette: "Relaxed A-line" });
      expect(run.promptMs).toBeGreaterThan(0);
      expect(run.decodeTokensPerSecond).toBeGreaterThan(0);
      expect(run.rawAnswer).toBe(JSON.stringify({ silhouette: "Relaxed A-line" }));
      expect(run.error).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe("DEFAULT_LLM_BUDGET", () => {
  it("pins the shipped completion deadline's measured derivation", () => {
    // The target device's measured table — prefill 31.8 tok/s and decode
    // 12.9 tok/s on the 6 GB Redmi Note 13 4G — affords an about-ten-second
    // deadline: six seconds of prefill for the prompt plus the transcript and
    // four of decode for the three short fields. The readable target no
    // longer sets it.
    expect(COMPLETION_DEADLINE_MS).toBe(10_000);
    expect(DEFAULT_LLM_BUDGET.budgetMs).toBe(COMPLETION_DEADLINE_MS);
  });

  it("keeps the generation cap under the deadline's post-prefill affordance", () => {
    // Six seconds of measured prefill leaves four seconds of decode, and four
    // seconds at 12.9 tok/s affords 51.6 tokens; the shipped cap sits below it,
    // so a slow run ends by the deadline and never at the cap.
    const postPrefillAffordance = ((COMPLETION_DEADLINE_MS - 6_000) / 1_000) * 12.9;

    expect(postPrefillAffordance).toBeCloseTo(51.6, 5);
    expect(DEFAULT_LLM_BUDGET.generationCap).toBe(41);
    expect(DEFAULT_LLM_BUDGET.generationCap).toBeLessThan(postPrefillAffordance);
  });
});

describe("llmBudgetFromBenchmark", () => {
  const RUN: BenchmarkRun = {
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

  it("re-derives the shipping budget from the table's measured prefill and decode rate", () => {
    // The measured table's six seconds of prefill leaves four of decode; its
    // 12.9 tok/s affords the same generation cap the shipping extractor runs.
    expect(llmBudgetFromBenchmark(RUN)).toEqual(DEFAULT_LLM_BUDGET);
  });

  it("shrinks the token cap at a slower measured decode rate, never the deadline", () => {
    expect(llmBudgetFromBenchmark({ ...RUN, decodeTokensPerSecond: 10 })).toEqual({
      budgetMs: COMPLETION_DEADLINE_MS,
      generationCap: 32,
    });
  });

  it("clamps the token cap at zero when prefill alone outruns the deadline", () => {
    expect(llmBudgetFromBenchmark({ ...RUN, promptMs: 12_000 })).toEqual({
      budgetMs: COMPLETION_DEADLINE_MS,
      generationCap: 0,
    });
  });
});
