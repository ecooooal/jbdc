import type { Candidates, FieldDef } from "@/features/extraction";

/**
 * The PatchValidator: the pipeline's judge of one merged candidate set.
 * Normalization has already happened once, before validation (in the
 * extraction package's normalizer, applied by the pipeline after the
 * merge), so the validator never rewrites a value: an accepted value is
 * the candidate's own text, and a rejected value keeps the model's raw
 * emitted text beside a machine-readable reason for the sheet's
 * "could not read" row.
 */

/** Why the validator refused one candidate value. */
export type PatchRejectionReason =
  "unknown-field" | "empty" | "wrong-kind" | "not-a-choice" | "too-long";

/** One refused candidate: its field, its raw emitted text, and why it was refused. */
export type RejectedCandidate = {
  key: string;
  /** The model's raw emitted text, exactly as the candidate carried it. */
  value: string;
  reason: PatchRejectionReason;
};

/** The validator's answer: the accepted candidates, and every refusal beside its reason. */
export type PatchValidation = {
  accepted: Candidates;
  rejected: RejectedCandidate[];
};

/**
 * The length bound each kind carries, in characters. A line is one short
 * phrase — the Design name's own 120-character cap is the line scale — and
 * a paragraph is a dictated passage, bounded far above a minute of speech.
 */
const MAX_LENGTH_BY_KIND: Record<FieldDef["kind"], number> = {
  line: 120,
  paragraph: 2_000,
  choice: 120,
};

/** Whether a value holds a line break a single-line field cannot. */
function hasLineBreak(value: string): boolean {
  return value.includes("\n") || value.includes("\r");
}

/**
 * Validates one candidate set against the field list. The validator owns
 * kind (a line or choice holds no line break; a paragraph may), choice
 * membership against the field's supplied options, and the length bound
 * for the field's kind. It never rewrites a value and never mutates the
 * set it reads. When the un-normalized set is passed beside the normalized
 * one, a rejected row carries that raw entry's text.
 */
export function validateCandidates(
  candidates: Candidates,
  fields: readonly FieldDef[],
  rawCandidates?: Candidates,
): PatchValidation {
  const byKey = new Map(fields.map((field) => [field.key, field]));
  const accepted: Candidates = {};
  const rejected: RejectedCandidate[] = [];

  for (const [key, value] of Object.entries(candidates)) {
    const field = byKey.get(key);
    const rawValue = rawCandidates?.[key] ?? value;

    if (!field) {
      rejected.push({ key, value: rawValue, reason: "unknown-field" });
      continue;
    }

    if (value.trim() === "") {
      rejected.push({ key, value: rawValue, reason: "empty" });
      continue;
    }

    if (field.kind !== "paragraph" && hasLineBreak(value)) {
      rejected.push({ key, value: rawValue, reason: "wrong-kind" });
      continue;
    }

    if (field.kind === "choice" && !(field.options?.includes(value) ?? false)) {
      rejected.push({ key, value: rawValue, reason: "not-a-choice" });
      continue;
    }

    if ([...value].length > MAX_LENGTH_BY_KIND[field.kind]) {
      rejected.push({ key, value: rawValue, reason: "too-long" });
      continue;
    }

    accepted[key] = value;
  }

  return { accepted, rejected };
}
