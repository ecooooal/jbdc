import { runDeterministicPass } from "../lib/deterministic-pass";
import { createLlmExtractor, type LlmRuntime } from "../lib/llm-extractor";
import { EXTRACTOR_CONTRACT_FIELDS, LLM_EXTRACTOR_FIXTURES } from "./llm-extractor-fixtures";

describe("the LLM extractor contract over stored Transcript fixtures", () => {
  it.each(LLM_EXTRACTOR_FIXTURES)(
    "emits the expected candidate set for $transcript",
    async (fixture) => {
      const runtime: LlmRuntime = {
        complete: async () => ({ text: fixture.answer, truncated: false }),
      };
      const extractor = createLlmExtractor(runtime);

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
      const extractor = createLlmExtractor(runtime);
      const outcome = await extractor.extract(fixture.transcript, EXTRACTOR_CONTRACT_FIELDS);

      if ("error" in outcome)
        throw new Error(`fixture failed to extract: ${outcome.error.message}`);

      const ruleCandidates = runDeterministicPass(fixture.transcript, EXTRACTOR_CONTRACT_FIELDS);
      const shared = Object.keys(outcome.candidates).filter((key) => key in ruleCandidates);

      expect(shared).toEqual([]);
    }
  });
});
