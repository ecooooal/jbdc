/**
 * One record's name rule: the cap, the noun its sentences name, and any
 * sentence that does not follow the shared frame. The policy is the record's
 * own, so the rule itself learns nothing about Categories, Collections,
 * Materials, Designs, or Image notes.
 */
export type NamePolicy = {
  /** The most characters the trimmed text may hold. */
  cap: number;
  /** The record's noun in its refusal sentences: "design", "note". */
  noun: string;
  /** The sentence a blank text is refused with; defaults to `A <noun> needs a name.` */
  emptyMessage?: string;
  /** The sentence an over-long text is refused with; defaults to `A <noun> name can be at most <cap> characters.` */
  tooLongMessage?: string;
};

/** What judging one typed text answered: the trimmed name, or the sentence that refused it. */
export type NameParseResult =
  { kind: "named"; name: string } | { kind: "refused"; message: string };

/**
 * The one name rule. It trims the typed text before judging it, so whitespace
 * alone is empty and a name carries no surrounding spaces into the store. It
 * refuses a blank or over-long text with the record's own sentence and answers
 * only the trimmed text, so a caller cannot store a name the rule has not
 * judged. A database, callback, or programming failure is not a refusal and is
 * not this function's to answer.
 */
export function parseName(text: string, policy: NamePolicy): NameParseResult {
  const name = text.trim();

  if (name.length === 0) {
    return {
      kind: "refused",
      message: policy.emptyMessage ?? `A ${policy.noun} needs a name.`,
    };
  }

  if (name.length > policy.cap) {
    return {
      kind: "refused",
      message:
        policy.tooLongMessage ?? `A ${policy.noun} name can be at most ${policy.cap} characters.`,
    };
  }

  return { kind: "named", name };
}
