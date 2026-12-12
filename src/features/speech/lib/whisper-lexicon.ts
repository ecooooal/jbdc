/**
 * The whisper-lexicon: the design form's own field vocabulary, authored by
 * the Owner — the labels the form's fields use — as one table. The speech
 * engine renders it into one framed glossary for its Whisper prompt; the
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
