/**
 * The whisper-lexicon: the design form's own field vocabulary, authored by
 * the Owner — the labels the form's fields use — as one table. The speech
 * engine will render it into one framed glossary for its Whisper prompt; the
 * model follows the prompt's style, never instructions written in it. A
 * field's few common values stay recorded beside their term, out of the
 * render: common words need no prompt space. The Owner's rare invented
 * names never join: the live vocabulary is a later half, and invented names
 * cannot be primed anyway. When the form gains fields, their labels join
 * this table.
 */

/** One term the form's own language carries. */
export type WhisperLexiconEntry = {
  /** The term exactly as the render carries it. */
  term: string;
  /** A field's few common values, recorded beside their term, never rendered. */
  values?: readonly string[];
};

/** The seed terms the Owner authored (2026-12-12), verbatim. */
export const WHISPER_LEXICON: readonly WhisperLexiconEntry[] = [
  { term: "silhouette" },
  { term: "neckline" },
  { term: "sleeve type" },
  { term: "garment details" },
  { term: "size range" },
  { term: "measurements" },
  { term: "construction notes" },
  { term: "concept" },
  { term: "mood" },
  { term: "inspiration" },
  { term: "intended feeling" },
  { term: "audience" },
  { term: "styling" },
  { term: "palette" },
  { term: "material" },
  { term: "color" },
  { term: "role", values: ["main", "secondary", "other"] },
  { term: "description" },
];

/**
 * The style-setting frame every render opens with, so the glossary is never
 * a bare unframed list: the model reads the prompt as text and follows its
 * style, and "Fashion design notes:" tells it what it is hearing.
 */
const PROMPT_FRAME = "Fashion design notes:";

/**
 * Whisper keeps only the last ~224 tokens of a prompt and silently drops all
 * earlier ones, so the render must stay under with headroom — the suite's
 * budget row holds it there as the form gains fields.
 */
export const WHISPER_PROMPT_TOKEN_BUDGET = 224;

/**
 * A conservative over-estimate of whisper's token count for English prose:
 * characters over three. Whisper's BPE answers roughly four characters per
 * token for ordinary English, so a render that passes this count has real
 * headroom, never a silent truncation.
 */
export function estimateWhisperTokens(text: string): number {
  return Math.ceil(text.length / 3);
}

/**
 * Renders the lexicon's terms as one framed glossary — the terms joined into
 * one flowing fragment, the last by "and" — with the entry's values left out:
 * common words need no prompt space. Deterministic: the same table answers
 * the same string. An empty table answers no prompt at all.
 */
export function renderWhisperLexiconPrompt(
  entries: readonly WhisperLexiconEntry[] = WHISPER_LEXICON,
): string {
  const terms = entries.map((entry) => entry.term);
  if (terms.length === 0) return "";
  const list =
    terms.length === 1
      ? terms[0]
      : terms.length === 2
        ? `${terms[0]} and ${terms[1]}`
        : `${terms.slice(0, -1).join(", ")}, and ${terms[terms.length - 1]}`;
  return `${PROMPT_FRAME} ${list}.`;
}
