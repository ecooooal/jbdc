/**
 * The extraction package's contracts. A field list names one Design field to
 * the passes; a candidate set is what a pass proposes before anything is
 * applied. Nothing here knows the Design form, audio, or a model runtime.
 */

/**
 * One field the extraction passes are offered. The pipeline assembles these
 * from the designs package's own keys, labels, and kind metadata plus the live
 * taxonomy names; the passes never read the form.
 */
export type FieldDef = {
  /** A Design editable field. */
  key: string;
  /** The form's own label, never a local map. */
  label: string;
  /** `paragraph` is the form's multiline flag. */
  kind: "line" | "paragraph" | "choice";
  /** Required when `kind` is `choice`: the live taxonomy names, never ids. */
  options?: string[];
  /** The two passes never share a field. */
  authority: "rule" | "llm";
  /** Required when `authority` is `rule`; names the rule. */
  rule?: string;
  /** Plain-language description used in the prompt. */
  hint: string;
};

/** Proposed values, not yet applied; an omitted key means "not mentioned". */
export type Candidates = Record<string, string>;

/** How an extraction run failed, and the one sentence a surface can show. */
export type ExtractError = {
  stage: "init" | "generate" | "parse" | "timeout";
  message: string;
};

/** Why a value the model's answer named never became a candidate. */
export type ExtractionDropReason =
  /** The model abstained: `none`, null, or blank. */
  | "abstained"
  /** The key is not an LLM-owned field, so the rules pass owns it. */
  | "not-owned";

/** One value the model's answer named that the extractor dropped, and why. */
export type ExtractionDrop = {
  key: string;
  /** The emitted text, or blank for a null abstention. */
  value: string;
  reason: ExtractionDropReason;
};

/**
 * What one extraction answers, success or failure: the run's measured prompt
 * time and decode rate, the model's raw answer, the candidate set that
 * survived the drops, one rejection reason for each value it dropped, and the
 * `ExtractError` stage when the run failed. A failure answers an empty set,
 * never a partial one.
 */
export type ExtractionRun = {
  /** The completion's prefill time in milliseconds; zero when it never ran. */
  promptMs: number;
  /** The completion's decode rate in tokens per second; zero when it never decoded. */
  decodeTokensPerSecond: number;
  /** The model's raw answer, exactly as emitted; blank when it never answered. */
  rawAnswer: string;
  /** The candidate set that survived the extractor's drops. */
  candidates: Candidates;
  /** One entry per value the extractor dropped, with the reason it was dropped. */
  rejected: ExtractionDrop[];
  /** The failure that replaced a candidate set, if any. */
  error: ExtractError | null;
};
