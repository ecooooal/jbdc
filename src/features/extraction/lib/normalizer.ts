import type { Candidates, FieldDef } from "./contracts";

/** Runs of whitespace inside a value collapse to one space; the ends are trimmed. */
const WHITESPACE = /\s+/g;

/** Trims a value and collapses its inner whitespace. */
export function normalizeText(value: string): string {
  return value.replace(WHITESPACE, " ").trim();
}

/**
 * The live taxonomy name a typed choice names, or undefined when it names
 * none. Casing and whitespace are ignored; the live spelling wins.
 */
export function canonicalChoice(value: string, options: readonly string[]): string | undefined {
  const wanted = normalizeText(value).toLowerCase();

  return options.find((option) => normalizeText(option).toLowerCase() === wanted);
}

/**
 * Normalizes every candidate once, before validation. A choice becomes its
 * live taxonomy name; a value that names no live option keeps its normalized
 * text, so the validator can reject it and the sheet can show what was read.
 */
export function normalizeCandidates(
  candidates: Candidates,
  fields: readonly FieldDef[],
): Candidates {
  const byKey = new Map(fields.map((field) => [field.key, field]));
  const normalized: Candidates = {};

  for (const [key, value] of Object.entries(candidates)) {
    const field = byKey.get(key);
    const text = normalizeText(value);

    normalized[key] =
      field?.kind === "choice" && field.options
        ? (canonicalChoice(text, field.options) ?? text)
        : text;
  }

  return normalized;
}
