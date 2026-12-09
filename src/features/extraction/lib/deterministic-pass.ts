import type { Candidates, FieldDef } from "./contracts";
import { normalizeText } from "./normalizer";

const REGEXP_SPECIAL = /[.*+?^${}()|[\]\\]/g;

function escapeRegExp(value: string): string {
  return value.replace(REGEXP_SPECIAL, "\\$&");
}

/** The index of a name as a whole phrase in the transcript, or -1. */
function matchIndex(text: string, name: string): number {
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(name)}(?![\\p{L}\\p{N}])`, "u");

  return text.search(pattern);
}

/** The longest live name the transcript contains, earliest first on a tie. */
function liveNameIn(text: string, options: readonly string[]): string | undefined {
  let best: { name: string; index: number; option: string } | undefined;

  for (const option of options) {
    const name = normalizeText(option).toLowerCase();
    if (name === "") continue;

    const index = matchIndex(text, name);
    if (index === -1) continue;

    const beatsBest =
      best === undefined ||
      name.length > best.name.length ||
      (name.length === best.name.length && index < best.index);

    if (beatsBest) best = { name, index, option };
  }

  return best?.option;
}

/**
 * The offline rules pass. It proposes Candidates only for fields whose
 * authority is `rule`, matching the live taxonomy names supplied through
 * `FieldDef.options` by whole name, ignoring casing and whitespace. The longest
 * live name wins when several match, so a specific Category beats a shorter one
 * it contains. A field with no match is omitted and stays unchanged; the model
 * never backfills it.
 */
export function runDeterministicPass(transcript: string, fields: readonly FieldDef[]): Candidates {
  const text = normalizeText(transcript).toLowerCase();
  const candidates: Candidates = {};

  for (const field of fields) {
    if (field.authority !== "rule" || field.kind !== "choice" || !field.options?.length) continue;

    const match = liveNameIn(text, field.options);
    if (match !== undefined) candidates[field.key] = match;
  }

  return candidates;
}
