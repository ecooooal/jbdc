import type { Candidates } from "@/features/extraction";

/**
 * The merge of the two extraction passes: a plain union of their candidate
 * sets. The LLM schema contains only LLM-owned fields, so the rules pass's
 * candidates and the extractor's are disjoint by construction and no field
 * is ever proposed twice. Neither set is mutated.
 */
export function mergeCandidates(ruleCandidates: Candidates, llmCandidates: Candidates): Candidates {
  return { ...ruleCandidates, ...llmCandidates };
}
