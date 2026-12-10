/**
 * The extraction evaluation harness: it replays stored Transcripts against
 * gold candidate sets and reports per-field precision and recall, record-level
 * all-correct, and the held-out split. It lives in the pipeline — the one
 * package permitted to import both stacks — because a replay composes the
 * deterministic pass, the LLM extractor, the merge, the normalizer, and the
 * validator behind one injected extraction function; the harness itself reads
 * no audio, loads no model, and knows no device.
 *
 * Scoring rules, stated so the numbers mean one thing:
 *
 * - A field is scored against the gold set on exact value (trimmed). A
 *   predicted value that only matches loosely (case, whitespace, or a
 *   trailing full stop apart) is a normalization-mismatch failure, never a
 *   hit, so the harness cannot flatter a sloppy normalizer.
 * - Both-empty fields — gold and predicted both omit the field — count as
 *   correct for record-level all-correct, and enter neither precision nor
 *   recall denominators. The report states this beside the numbers.
 * - Precision and recall are reported per field, never averaged. A rate
 *   with no denominator is null, written "n/a", never zero.
 * - Every extraction failure is classified into exactly one of the ten
 *   classes below; the scorer's precedence — normalization, then
 *   granularity, then `classifyMismatch` — guarantees one class per
 *   failure. An explicit abstention on a gold field is a recall
 *   miss tracked separately from failures, never a failure itself.
 * - The held-out rate carries a Wilson score interval, and the headline
 *   names the Owner, the device, and the split beside the number.
 */

import type { Candidates, FieldDef } from "@/features/extraction";
import type { Transcript } from "@/features/speech";
import { HELD_OUT_SPLIT, validateHeldOutSplit } from "./held-out-split";

/** One stored corpus record: its settled Transcript and its gold candidate set. */
export type EvaluationRecord = {
  /** The record's corpus name, e.g. `corpus-001`. */
  name: string;
  /** The stored final Transcript JSON beside the recording. */
  transcript: Transcript;
  /** The Owner-authored gold candidate set; an omitted key was not meant. */
  gold: Candidates;
};

/** How a replayed extraction ran when it could not produce candidates at all. */
export type EvaluationRunError = "timeout" | "truncated-or-unparseable";

/**
 * One replayed extraction's answer, as the harness reads it: the accepted
 * candidates, the fields the model explicitly abstained on, the fields the
 * validator rejected, or the run error that replaced all of them.
 */
export type PredictedExtraction = {
  candidates: Candidates;
  abstainedFields: readonly string[];
  rejectedFields: readonly string[];
  error: EvaluationRunError | null;
};

/** The extractor a replay drives: one stored Transcript text in, one answer out. */
export type EvaluationExtractor = (
  transcriptText: string,
  fields: readonly FieldDef[],
) => Promise<PredictedExtraction>;

/** The ten failure classes (#174); every failure carries exactly one. */
export type EvaluationFailureClass =
  | "hallucinated-value"
  | "omitted-value"
  | "wrong-field"
  | "wrong-granularity"
  | "normalization-mismatch"
  | "choice-mismatch"
  | "rejected-by-validator"
  | "truncated-or-unparseable"
  | "echo-of-the-schema-or-hint"
  | "timeout";

/** All ten classes, in the parent spec's order. */
export const EVALUATION_FAILURE_CLASSES: readonly EvaluationFailureClass[] = [
  "hallucinated-value",
  "omitted-value",
  "wrong-field",
  "wrong-granularity",
  "normalization-mismatch",
  "choice-mismatch",
  "rejected-by-validator",
  "truncated-or-unparseable",
  "echo-of-the-schema-or-hint",
  "timeout",
];

/** One classified failure: its record and field, its one class, and the values at stake. */
export type EvaluationFailure = {
  record: string;
  /** Absent only when a record-level run error names no field. */
  field?: string;
  failureClass: EvaluationFailureClass;
  gold?: string;
  predicted?: string;
};

/** One explicit abstention on a gold field: a recall miss, tracked apart from failures. */
export type EvaluationAbstention = {
  record: string;
  field: string;
};

/** One field's precision and recall over the corpus; a null rate had no denominator. */
export type FieldScore = {
  field: string;
  precision: number | null;
  recall: number | null;
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
};

/** A proportion with its Wilson score interval; the interval is null with no records. */
export type HeldOutScore = {
  correct: number;
  total: number;
  rate: number | null;
  wilson: { low: number; high: number } | null;
};

/** Who measured, on what, over which split — named beside the number in every report. */
export type EvaluationContext = {
  owner: string;
  device: string;
  heldOutNames: ReadonlySet<string>;
};

/** The harness's full answer over one corpus. */
export type EvaluationReport = {
  /** Per-field precision and recall, in field-list order; never an average. */
  perField: FieldScore[];
  /** Record-level all-correct over the whole corpus. */
  allCorrect: HeldOutScore;
  /** Record-level all-correct over the frozen held-out split only. */
  heldOut: HeldOutScore;
  /** Both-empty fields count as correct (see the module rule); stated, never silent. */
  bothEmptyCountsAsCorrect: true;
  /** Every failure, each with exactly one of the ten classes. */
  failures: EvaluationFailure[];
  /** Failures counted per class; every class is present, zero when none occurred. */
  failuresByClass: Record<EvaluationFailureClass, number>;
  /** Abstentions on gold fields, tracked separately from failures. */
  abstentions: EvaluationAbstention[];
};

/** The canonical JSON of one stored Transcript: fixed key order, so its hash is stable. */
export function canonicalTranscriptJson(transcript: Transcript): string {
  return JSON.stringify({
    text: transcript.text,
    segments: transcript.segments.map((segment) => ({
      text: segment.text,
      t0: segment.t0,
      t1: segment.t1,
      sliceIndex: segment.sliceIndex,
    })),
    language: transcript.language,
    audioMs: transcript.audioMs,
    finalizeMs: transcript.finalizeMs,
  });
}

/** A value as loose comparison reads it: whitespace collapsed, ends trimmed, case folded, one trailing full stop dropped. */
function looseText(value: string): string {
  const collapsed = value.replace(/\s+/g, " ").trim().toLowerCase();
  return collapsed.endsWith(".") ? collapsed.slice(0, -1) : collapsed;
}

function rate(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : numerator / denominator;
}

/** The Wilson score interval for a proportion at z = 1.96; null when there is nothing to score. */
export function wilsonInterval(
  correct: number,
  total: number,
): { low: number; high: number } | null {
  if (total === 0) return null;

  const z = 1.96;
  const p = correct / total;
  const denominator = 1 + (z * z) / total;
  const centre = p + (z * z) / (2 * total);
  const margin = z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total));

  return {
    low: Math.max(0, (centre - margin) / denominator),
    high: Math.min(1, (centre + margin) / denominator),
  };
}

function score(correct: number, total: number): HeldOutScore {
  return { correct, total, rate: rate(correct, total), wilson: wilsonInterval(correct, total) };
}

/**
 * The one class of a both-present mismatch the caller leaves to this
 * function, by precedence: an echo of the schema or hint, a value that
 * belongs to another field, a wrong choice on a choice field, and finally
 * a hallucinated value with no support in the gold set. The caller
 * (`evaluateExtractions`) decides before calling this function, in this
 * order: normalization-mismatch first (a value that only differs loosely),
 * then wrong-granularity (one value contains the other).
 */
function classifyMismatch(
  field: FieldDef,
  predicted: string,
  goldByField: Candidates,
): EvaluationFailureClass {
  const loosePredicted = looseText(predicted);

  if (loosePredicted === looseText(field.label) || loosePredicted === looseText(field.hint)) {
    return "echo-of-the-schema-or-hint";
  }

  const wrongField = Object.entries(goldByField).some(
    ([key, value]) => key !== field.key && looseText(value) === loosePredicted,
  );
  if (wrongField) return "wrong-field";

  if (field.kind === "choice") return "choice-mismatch";

  return "hallucinated-value";
}

/**
 * Scores gold sets against predicted extractions over one field list.
 * Fields outside the list are never scored; a predicted key the list does
 * not offer is ignored, as the validator would have rejected it upstream.
 */
export function evaluateExtractions(
  inputs: readonly { record: EvaluationRecord; predicted: PredictedExtraction }[],
  fields: readonly FieldDef[],
  context: EvaluationContext,
): EvaluationReport {
  const perField = new Map<string, FieldScore>(
    fields.map((field) => [
      field.key,
      {
        field: field.key,
        precision: null,
        recall: null,
        truePositives: 0,
        falsePositives: 0,
        falseNegatives: 0,
      },
    ]),
  );
  const failures: EvaluationFailure[] = [];
  const abstentions: EvaluationAbstention[] = [];
  const failuresByClass = Object.fromEntries(
    EVALUATION_FAILURE_CLASSES.map((failureClass) => [failureClass, 0]),
  ) as Record<EvaluationFailureClass, number>;
  let allCorrectCount = 0;
  let heldOutCorrectCount = 0;
  let heldOutTotalCount = 0;

  const fail = (failure: EvaluationFailure) => {
    failures.push(failure);
    failuresByClass[failure.failureClass] += 1;
  };

  for (const { record, predicted } of inputs) {
    let recordCorrect = true;
    let recordHasGold = false;

    for (const field of fields) {
      const fieldScore = perField.get(field.key);
      if (!fieldScore) continue;

      const gold = record.gold[field.key];
      const value = predicted.candidates[field.key];
      const hasGold = gold !== undefined && gold.trim() !== "";
      const hasValue = value !== undefined && value.trim() !== "";

      if (hasGold) recordHasGold = true;

      if (predicted.error !== null) {
        recordCorrect = false;

        if (hasGold) {
          fail({ record: record.name, field: field.key, failureClass: predicted.error, gold });
          fieldScore.falseNegatives += 1;
        }
        continue;
      }

      if (!hasGold && !hasValue) continue; // Both-empty: correct, in no denominator.

      if (hasGold && hasValue) {
        if (value.trim() === gold.trim()) {
          fieldScore.truePositives += 1;
          continue;
        }

        fieldScore.falsePositives += 1;
        fieldScore.falseNegatives += 1;
        recordCorrect = false;

        if (looseText(value) === looseText(gold)) {
          fail({
            record: record.name,
            field: field.key,
            failureClass: "normalization-mismatch",
            gold,
            predicted: value,
          });
        } else if (
          looseText(value).includes(looseText(gold)) ||
          looseText(gold).includes(looseText(value))
        ) {
          fail({
            record: record.name,
            field: field.key,
            failureClass: "wrong-granularity",
            gold,
            predicted: value,
          });
        } else {
          fail({
            record: record.name,
            field: field.key,
            failureClass: classifyMismatch(field, value, record.gold),
            gold,
            predicted: value,
          });
        }
        continue;
      }

      if (hasValue) {
        fieldScore.falsePositives += 1;
        recordCorrect = false;
        const loosePredicted = looseText(value);
        const failureClass =
          loosePredicted === looseText(field.label) || loosePredicted === looseText(field.hint)
            ? "echo-of-the-schema-or-hint"
            : "hallucinated-value";
        fail({ record: record.name, field: field.key, failureClass, predicted: value });
        continue;
      }

      // Gold present, predicted absent.
      fieldScore.falseNegatives += 1;
      recordCorrect = false;

      if (predicted.abstainedFields.includes(field.key)) {
        abstentions.push({ record: record.name, field: field.key });
      } else if (predicted.rejectedFields.includes(field.key)) {
        fail({
          record: record.name,
          field: field.key,
          failureClass: "rejected-by-validator",
          gold,
        });
      } else {
        fail({ record: record.name, field: field.key, failureClass: "omitted-value", gold });
      }
    }

    if (predicted.error !== null && !recordHasGold) {
      recordCorrect = false;
      fail({ record: record.name, failureClass: predicted.error });
    }

    if (recordCorrect) allCorrectCount += 1;

    if (context.heldOutNames.has(record.name)) {
      heldOutTotalCount += 1;
      if (recordCorrect) heldOutCorrectCount += 1;
    }
  }

  for (const fieldScore of perField.values()) {
    fieldScore.precision = rate(
      fieldScore.truePositives,
      fieldScore.truePositives + fieldScore.falsePositives,
    );
    fieldScore.recall = rate(
      fieldScore.truePositives,
      fieldScore.truePositives + fieldScore.falseNegatives,
    );
  }

  return {
    perField: [...perField.values()],
    allCorrect: score(allCorrectCount, inputs.length),
    heldOut: score(heldOutCorrectCount, heldOutTotalCount),
    bothEmptyCountsAsCorrect: true,
    failures,
    failuresByClass,
    abstentions,
  };
}

/**
 * Replays stored Transcripts through one extractor, in record order, and
 * scores the answers against the gold sets. One record's extraction answers
 * before the next begins, so a frozen split is measured with no drift
 * between records. The records must still match the frozen held-out split
 * under `sha256`; a corpus that does not is refused, listing every
 * violation, before the first replay.
 */
export async function runEvaluation(
  records: readonly EvaluationRecord[],
  fields: readonly FieldDef[],
  extract: EvaluationExtractor,
  context: EvaluationContext,
  sha256: (canonicalJson: string) => string,
): Promise<EvaluationReport> {
  const violations = validateHeldOutSplit(HELD_OUT_SPLIT, records, sha256);

  if (violations.length > 0) {
    throw new Error(`The corpus does not match the frozen held-out split: ${violations.join(" ")}`);
  }

  const inputs: { record: EvaluationRecord; predicted: PredictedExtraction }[] = [];

  for (const record of records) {
    inputs.push({ record, predicted: await extract(record.transcript.text, fields) });
  }

  return evaluateExtractions(inputs, fields, context);
}

function formatRate(value: number | null): string {
  return value === null ? "n/a" : value.toFixed(3);
}

function splitLabel(context: EvaluationContext, report: EvaluationReport): string {
  return `${report.heldOut.total} held-out record${report.heldOut.total === 1 ? "" : "s"}`;
}

/**
 * The report as one readable block: the headline names the Owner, the device,
 * and the split beside the held-out number; per-field precision and recall
 * follow without an average; and the both-empty rule is stated outright.
 */
export function formatEvaluationReport(
  report: EvaluationReport,
  context: EvaluationContext,
): string {
  const lines = [
    `Measured for ${context.owner} on ${context.device}, ${splitLabel(context, report)}: ` +
      `${report.heldOut.correct}/${report.heldOut.total} all-correct` +
      (report.heldOut.wilson
        ? ` (rate ${formatRate(report.heldOut.rate)}, Wilson 95% [${formatRate(report.heldOut.wilson.low)}, ${formatRate(report.heldOut.wilson.high)}])`
        : "") +
      ".",
    `All-correct over the whole corpus: ${report.allCorrect.correct}/${report.allCorrect.total}` +
      (report.allCorrect.rate === null ? "." : ` (rate ${formatRate(report.allCorrect.rate)}).`),
    "Both-empty fields count as correct.",
    "Per-field precision and recall:",
    ...report.perField.map(
      (fieldScore) =>
        `  ${fieldScore.field}: precision ${formatRate(fieldScore.precision)}, recall ${formatRate(fieldScore.recall)} ` +
        `(TP ${fieldScore.truePositives}, FP ${fieldScore.falsePositives}, FN ${fieldScore.falseNegatives})`,
    ),
    `Failures by class: ${EVALUATION_FAILURE_CLASSES.map((failureClass) => `${failureClass} ${report.failuresByClass[failureClass]}`).join(", ")}.`,
    `Abstentions: ${report.abstentions.length} (tracked separately from failures).`,
  ];

  return lines.join("\n");
}
