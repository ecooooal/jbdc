/**
 * Entry exports that predate `check-entry-exports.mjs`.
 *
 * The rule — an entry point exports only what another package imports — landed
 * in CODING_STANDARDS.md after these packages had already broken it. The check
 * records that debt once so it can gate every new export; the list only
 * shrinks, by deleting a name as its package is cleaned.
 *
 * The one exception is a public seam a ticket declares before its consumer
 * lands on the same slice. Its comment names the consuming work, and it is
 * removed as that work imports the name.
 */
export const baseline = {
  // The extraction package's public seam (CODING_STANDARDS.md, #175). #179
  // assembles the field list and calls the rules pass and the normalizer; its
  // state machine surfaces an ExtractError. Remove each name as #179 imports it.
  "src/features/extraction/index.ts": [
    "Candidates",
    "ExtractError",
    "ExtractOutcome",
    "FieldDef",
    "LlmBudget",
    "LlmExtractor",
    "llmBudgetFromBenchmark",
    "normalizeCandidates",
    "runDeterministicPass",
  ],
  // #179 composes the real extractor behind the pipeline's Expo seam. Remove
  // the name as that work imports it.
  "src/features/extraction/expo.ts": ["createExpoLlmExtractor"],
};
