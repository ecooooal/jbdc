import { runDeterministicPass } from "../lib/deterministic-pass";
import {
  createLlmExtractor,
  type LlmBudget,
  type LlmCompletionTimings,
  type LlmRuntime,
} from "../lib/llm-extractor";
import { EXTRACTOR_CONTRACT_FIELDS, LLM_EXTRACTOR_FIXTURES } from "./llm-extractor-fixtures";

const BUDGET: LlmBudget = { budgetMs: 2_000, generationCap: 40 };

/** The timings a mocked runtime reports: prefill 500 ms, then 40 tokens in 2 s. */
const TIMINGS: LlmCompletionTimings = { promptMs: 500, predictedTokens: 40, predictedMs: 2_000 };

describe("the LLM extractor contract over stored Transcript fixtures", () => {
  it.each(LLM_EXTRACTOR_FIXTURES)(
    "answers one run record carrying the expected candidate set for $transcript",
    async (fixture) => {
      const runtime: LlmRuntime = {
        complete: async () => ({ text: fixture.answer, truncated: false, timings: TIMINGS }),
      };
      const extractor = createLlmExtractor(runtime, BUDGET);

      await expect(
        extractor.extract(fixture.transcript, EXTRACTOR_CONTRACT_FIELDS),
      ).resolves.toMatchObject({ candidates: fixture.candidates, error: null });
    },
  );

  it("carries the prompt time, decode rate, raw answer, and every dropped value's reason", async () => {
    const answer = JSON.stringify({
      silhouette: "Relaxed A-line",
      neckline: "none",
      categoryId: "Coat",
    });
    const runtime: LlmRuntime = {
      complete: async () => ({ text: answer, truncated: false, timings: TIMINGS }),
    };
    const extractor = createLlmExtractor(runtime, BUDGET);

    await expect(
      extractor.extract("A relaxed A-line coat.", EXTRACTOR_CONTRACT_FIELDS),
    ).resolves.toEqual({
      promptMs: 500,
      decodeTokensPerSecond: 20,
      rawAnswer: answer,
      candidates: { silhouette: "Relaxed A-line" },
      rejected: [
        { key: "neckline", value: "none", reason: "abstained" },
        { key: "categoryId", value: "Coat", reason: "not-owned" },
      ],
      error: null,
    });
  });

  it("warms the model's load without asking a completion", async () => {
    const load = jest.fn(async () => {});
    const complete = jest.fn(async () => ({
      text: "{}",
      truncated: false,
      timings: TIMINGS,
    }));
    const extractor = createLlmExtractor({ load, complete }, BUDGET);

    await extractor.warm();

    expect(load).toHaveBeenCalledTimes(1);
    expect(complete).not.toHaveBeenCalled();
  });

  it("swallows a warm failure, and the extraction at stop names it", async () => {
    let loads = 0;
    const runtime: LlmRuntime = {
      load: async () => {
        loads += 1;

        throw { stage: "init", message: "The extraction model could not load." };
      },
      complete: async () => ({ text: "{}", truncated: false, timings: TIMINGS }),
    };
    const extractor = createLlmExtractor(runtime, BUDGET);

    await expect(extractor.warm()).resolves.toBeUndefined();
    await expect(
      extractor.extract("A relaxed A-line coat.", EXTRACTOR_CONTRACT_FIELDS),
    ).resolves.toMatchObject({
      candidates: {},
      error: { stage: "init", message: "The extraction model could not load." },
    });
    expect(loads).toBe(2);
  });

  it("swallows a load port that throws synchronously", async () => {
    const runtime: LlmRuntime = {
      load: () => {
        throw new Error("The load port threw.");
      },
      complete: async () => ({ text: "{}", truncated: false, timings: TIMINGS }),
    };
    const extractor = createLlmExtractor(runtime, BUDGET);

    await expect(extractor.warm()).resolves.toBeUndefined();
  });

  it("names the failing stage on a run record with no candidate set", async () => {
    const runtime: LlmRuntime = {
      complete: async () => {
        throw { stage: "init", message: "The extraction model could not load." };
      },
    };
    const extractor = createLlmExtractor(runtime, BUDGET);

    await expect(
      extractor.extract("A relaxed A-line coat.", EXTRACTOR_CONTRACT_FIELDS),
    ).resolves.toEqual({
      promptMs: 0,
      decodeTokensPerSecond: 0,
      rawAnswer: "",
      candidates: {},
      rejected: [],
      error: { stage: "init", message: "The extraction model could not load." },
    });
  });

  it("stays disjoint from the rules pass over the same stored transcripts", async () => {
    for (const fixture of LLM_EXTRACTOR_FIXTURES) {
      const runtime: LlmRuntime = {
        complete: async () => ({ text: fixture.answer, truncated: false, timings: TIMINGS }),
      };
      const extractor = createLlmExtractor(runtime, BUDGET);
      const run = await extractor.extract(fixture.transcript, EXTRACTOR_CONTRACT_FIELDS);

      if (run.error !== null) throw new Error(`fixture failed to extract: ${run.error.message}`);

      const ruleCandidates = runDeterministicPass(fixture.transcript, EXTRACTOR_CONTRACT_FIELDS);
      const shared = Object.keys(run.candidates).filter((key) => key in ruleCandidates);

      expect(shared).toEqual([]);
    }
  });
});
