import type { Candidates, FieldDef } from "../lib/contracts";

/**
 * Stored Transcript fixtures for the extractor's contract tests: a transcript
 * text, the raw answer a runtime returned for it, and the candidate set that
 * answer must emit. No fixture carries audio or a model — the runtime is
 * mocked, so the contract runs with no native code and no microphone.
 */
export type LlmExtractorFixture = {
  transcript: string;
  /** The raw model text the mocked runtime answers. */
  answer: string;
  /** The candidate set the extractor must emit for that answer. */
  candidates: Candidates;
};

function field(overrides: Pick<FieldDef, "key"> & Partial<FieldDef>): FieldDef {
  return { label: overrides.key, kind: "line", authority: "llm", hint: "", ...overrides };
}

/** The field list the contract runs over: the three short LLM fields beside the two rule-owned fields. */
export const EXTRACTOR_CONTRACT_FIELDS: readonly FieldDef[] = [
  field({ key: "silhouette", label: "Silhouette", hint: "Overall clothing shape" }),
  field({ key: "neckline", label: "Neckline", hint: "Neckline design" }),
  field({ key: "sleeveType", label: "Sleeve type", hint: "Sleeve construction" }),
  field({
    key: "categoryId",
    label: "Category",
    kind: "choice",
    authority: "rule",
    rule: "category",
    options: ["Coat", "Dress"],
  }),
  field({
    key: "collectionId",
    label: "Collection",
    kind: "choice",
    authority: "rule",
    rule: "collection",
    options: ["SS24"],
  }),
];

export const LLM_EXTRACTOR_FIXTURES: readonly LlmExtractorFixture[] = [
  {
    transcript:
      "A relaxed A-line wool coat with a wide boat neckline and dropped-shoulder long sleeves, from the SS24 collection.",
    answer: JSON.stringify({
      silhouette: "Relaxed A-line",
      neckline: "Wide boat neck",
      sleeveType: "Dropped shoulder, long",
      categoryId: "Coat",
    }),
    candidates: {
      silhouette: "Relaxed A-line",
      neckline: "Wide boat neck",
      sleeveType: "Dropped shoulder, long",
    },
  },
  {
    transcript: "A slip dress with a cowl neckline.",
    answer: JSON.stringify({ silhouette: "none", neckline: "Cowl", sleeveType: "none" }),
    candidates: { neckline: "Cowl" },
  },
  {
    transcript: "Something quiet in cream wool.",
    answer: JSON.stringify({ silhouette: "none", neckline: "none", sleeveType: "none" }),
    candidates: {},
  },
];
