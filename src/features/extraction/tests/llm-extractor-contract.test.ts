import { runDeterministicPass } from "../lib/deterministic-pass";
import { createLlmExtractor, type LlmBudget, type LlmRuntime } from "../lib/llm-extractor";
import { EXTRACTOR_CONTRACT_FIELDS, LLM_EXTRACTOR_FIXTURES } from "./llm-extractor-fixtures";

const BUDGET: LlmBudget = { budgetMs: 2_000, generationCap: 40 };

describe("the LLM extractor contract over stored Transcript fixtures", () => {
  it.each(LLM_EXTRACTOR_FIXTURES)(
    "emits the expected candidate set for $transcript",
    async (fixture) => {
      const runtime: LlmRuntime = {
        complete: async () => ({ text: fixture.answer, truncated: false }),
      };
      const extractor = createLlmExtractor(runtime, BUDGET);

      await expect(
        extractor.extract(fixture.transcript, EXTRACTOR_CONTRACT_FIELDS),
      ).resolves.toEqual({ candidates: fixture.candidates });
    },
  );

  it("stays disjoint from the rules pass over the same stored transcripts", async () => {
    for (const fixture of LLM_EXTRACTOR_FIXTURES) {
      const runtime: LlmRuntime = {
        complete: async () => ({ text: fixture.answer, truncated: false }),
      };
      const extractor = createLlmExtractor(runtime, BUDGET);
      const outcome = await extractor.extract(fixture.transcript, EXTRACTOR_CONTRACT_FIELDS);

      if ("error" in outcome)
        throw new Error(`fixture failed to extract: ${outcome.error.message}`);

      const ruleCandidates = runDeterministicPass(fixture.transcript, EXTRACTOR_CONTRACT_FIELDS);
      const shared = Object.keys(outcome.candidates).filter((key) => key in ruleCandidates);

      expect(shared).toEqual([]);
    }
  });
});
