import { DESIGN_FIELD_KINDS, SPECIFICATION_FIELDS, type DesignFieldKind } from "@/features/designs";
import {
  BENCHMARK_GENERATION_CAP,
  READABLE_COMPLETION_BUDGET_MS,
  type BenchmarkRun,
  type FieldDef,
  type LlmBenchmark,
  type LlmBudget,
} from "@/features/extraction";

/**
 * The Voice Feature benchmark the Edit diagnostics surface runs. The pipeline
 * is the one package permitted to import both stacks, so it assembles the
 * fields from the Design form's own definitions and hands them to the
 * extraction benchmark: the surface asks for one run and learns nothing of
 * fields.
 */

/** The benchmark the diagnostics strip runs: one measured run over the assembled fields. */
export type VoiceFeatureBenchmark = {
  /** Loads the model, runs one completion under the real schema, and answers its measurement. */
  run(): Promise<BenchmarkRun>;
};

/**
 * How many short fields the initial cut measures. One long free-text field
 * costs about three short ones, so the cut starts with the short fields the
 * budget admits and Gate G0 re-decides it from the measurement.
 */
const INITIAL_FIELD_COUNT = 3;

/**
 * The initial LLM fields, assembled from the form's own Specification
 * definitions: the first short (single-line) fields, in the form's order,
 * each owned by the model. The placeholder is the field's plain-language
 * description, which the prompt restates.
 */
export function initialLlmFields(): FieldDef[] {
  const kindByField = new Map<string, DesignFieldKind>(
    DESIGN_FIELD_KINDS.map(({ field, kind }) => [field, kind]),
  );

  return SPECIFICATION_FIELDS.filter((field) => kindByField.get(field.field) === "line")
    .slice(0, INITIAL_FIELD_COUNT)
    .map((field) => ({
      key: field.field,
      label: field.label,
      kind: kindByField.get(field.field) ?? "line",
      authority: "llm",
      hint: field.placeholder,
    }));
}

/**
 * The extraction budget the shipping extractor runs under: the whole
 * completion deadline `llmBudgetFromBenchmark` affords every run — the
 * five-second readable target minus the measured speech share — and the
 * benchmark's generation cap, so a completion that would outrun the deadline
 * answers timeout and the sheet degrades to the rule-owned rows. The device
 * gate's measured table replaces the cap from its own measurement.
 */
export const VOICE_FEATURE_EXTRACTION_BUDGET: LlmBudget = {
  budgetMs: READABLE_COMPLETION_BUDGET_MS,
  generationCap: BENCHMARK_GENERATION_CAP,
};

/** The diagnostics benchmark over an extraction benchmark: it supplies the assembled fields. */
export function createVoiceFeatureBenchmark(benchmark: LlmBenchmark): VoiceFeatureBenchmark {
  return {
    run: () => benchmark.run(initialLlmFields()),
  };
}
