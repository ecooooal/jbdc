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
