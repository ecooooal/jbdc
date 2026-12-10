import type { FieldDef } from "./contracts";
import type { LLM_COMPLETION_SETTINGS, LLM_CONTEXT_SETTINGS } from "./llm-settings";

/**
 * The LLM benchmark's pure parts. The Expo adapter loads the real model with
 * the shipping settings, runs one completion under the real schema, and hands
 * the timings back here; what the schema is, what the prompt says, what the
 * speeds are, and what the one structured line reads are decided in this
 * module, away from the native runtime.
 */

/** One completion's measured phases, as the runtime reported them. */
export type BenchmarkTimings = {
  promptTokens: number;
  promptMs: number;
  predictedTokens: number;
  predictedMs: number;
};

/** The completion settings a benchmark run records: the shipping settings, plus the generation cap on a real run. */
export type BenchmarkCompletionSettings = typeof LLM_COMPLETION_SETTINGS & { n_predict?: number };

/** One benchmark run: prefill and decode speeds, their counts and times, the settings and field keys it ran under, and the process's peak RSS after it. */
export type BenchmarkRun = {
  promptTokens: number;
  promptMs: number;
  prefillTokensPerSecond: number;
  predictedTokens: number;
  predictedMs: number;
  decodeTokensPerSecond: number;
  context: typeof LLM_CONTEXT_SETTINGS;
  completion: BenchmarkCompletionSettings;
  /** The ordered keys of the fields the run ran against. */
  fieldKeys: readonly string[];
  /** The process's absolute peak RSS after the run, or null when the platform cannot say. */
  peakRssBytes: number | null;
};

/**
 * The benchmark port: what the diagnostics surface asks for. The real adapter
 * at the Expo seam loads the model per run; a suite substitutes a fake.
 */
export type LlmBenchmark = {
  /** Runs one completion over the given fields and measures it. */
  run(fields: readonly FieldDef[]): Promise<BenchmarkRun>;
};

/**
 * The generation cap one benchmark completion allows. The schema's JSON over
 * the short fields is a few dozen tokens; 256 leaves the model's answer room
 * to finish or abstain without the cap becoming the measurement.
 */
export const BENCHMARK_GENERATION_CAP = 256;

/** The transcript the benchmark prompt reads, standing in for a dictation. */
export const BENCHMARK_TRANSCRIPT =
  "A cream wool coat with a wide lapel and dropped shoulders, a high round neckline and long set-in sleeves.";

/** One field's schema entry: a string, constrained to its live options for a choice. */
export type ExtractionSchemaProperty = { type: "string"; enum?: string[] };

/** The schema the extractor ships: an object of the LLM-owned fields, every one optional. */
export type ExtractionSchema = {
  type: "object";
  properties: Record<string, ExtractionSchemaProperty>;
  additionalProperties: false;
};

/**
 * The LLM-owned fields among the given fields, in the given order. The one
 * selection every benchmark consumer shares — schema, prompt, and the run's
 * field keys — so the candidate sets stay disjoint by construction.
 */
export function llmOwnedFields(fields: readonly FieldDef[]): FieldDef[] {
  return fields.filter((field) => field.authority === "llm");
}

/**
 * The real schema over the given fields. Only LLM-owned fields enter it, so
 * the two passes' candidate sets stay disjoint by construction; every field
 * is optional, because a required-everywhere schema would force the model to
 * invent values for fields the transcript never mentioned. A choice field is
 * constrained to its live options. The grammar constrains output tokens only —
 * the model never sees this schema — so the prompt restates the fields in
 * prose (see `buildBenchmarkPrompt`).
 */
export function buildExtractionSchema(fields: readonly FieldDef[]): ExtractionSchema {
  const properties: Record<string, ExtractionSchemaProperty> = {};

  for (const field of llmOwnedFields(fields)) {
    properties[field.key] =
      field.kind === "choice" && field.options
        ? { type: "string", enum: [...field.options] }
        : { type: "string" };
  }

  return { type: "object", properties, additionalProperties: false };
}

/** The benchmark prompt's two halves: the invariant field restatement and the transcript read last. */
export type BenchmarkPrompt = {
  system: string;
  transcript: string;
};

/**
 * The prose-schema prompt over the given fields and transcript. It declares
 * the LLM-owned fields in the schema's fixed key order — each label restated
 * with its hint, since the grammar constrains tokens the model never sees the
 * schema for — and tells the model to abstain with `none` for a field the
 * transcript does not mention. The transcript follows last, so the invariant
 * prefix stays cacheable across recordings.
 */
export function buildExtractionPrompt(
  fields: readonly FieldDef[],
  transcript: string,
): BenchmarkPrompt {
  const declared = llmOwnedFields(fields).map((field) => `${field.label}: ${field.hint}`);

  return {
    system: [
      "Read the transcript and answer with a JSON object naming only the fields it mentions.",
      ...declared,
      'Answer "none" for a field the transcript does not mention.',
    ].join("\n"),
    transcript,
  };
}

/** The prompt one benchmark completion runs: the extraction prompt over the benchmark transcript. */
export function buildBenchmarkPrompt(fields: readonly FieldDef[]): BenchmarkPrompt {
  return buildExtractionPrompt(fields, BENCHMARK_TRANSCRIPT);
}

/** Tokens per second over one phase, or zero when the phase took no time. */
function tokensPerSecond(tokens: number, ms: number): number {
  return ms > 0 ? (tokens * 1_000) / ms : 0;
}

/** One run, measured: the phase counts and times with the speeds they imply, beside the settings and field keys it ran under and the process's peak RSS after it. */
export function benchmarkRunFromTimings(
  timings: BenchmarkTimings,
  evidence: {
    settings: {
      context: typeof LLM_CONTEXT_SETTINGS;
      completion: BenchmarkCompletionSettings;
    };
    fields: readonly FieldDef[];
    peakRssBytes: number | null;
  },
): BenchmarkRun {
  return {
    promptTokens: timings.promptTokens,
    promptMs: timings.promptMs,
    prefillTokensPerSecond: tokensPerSecond(timings.promptTokens, timings.promptMs),
    predictedTokens: timings.predictedTokens,
    predictedMs: timings.predictedMs,
    decodeTokensPerSecond: tokensPerSecond(timings.predictedTokens, timings.predictedMs),
    context: evidence.settings.context,
    completion: evidence.settings.completion,
    fieldKeys: llmOwnedFields(evidence.fields).map((field) => field.key),
    peakRssBytes: evidence.peakRssBytes,
  };
}

/**
 * The one line `adb logcat` receives per benchmark run. The JSON is the whole
 * run, so the G0 table is assembled from logcat exactly as the A5 table is.
 */
export function formatBenchmarkRun(run: BenchmarkRun): string {
  return `[benchmark] ${JSON.stringify(run)}`;
}

/** The peak RSS line in a Linux process status: `VmHWM` is the high-water mark, in kB. */
const PEAK_RSS_LINE = /^VmHWM:\s+(\d+)\s+kB/m;

/**
 * The process's peak RSS from its `/proc/self/status` text, in bytes, or null
 * when the text names no high-water mark — every platform but Android's.
 */
export function parsePeakRssBytes(statusText: string): number | null {
  const match = PEAK_RSS_LINE.exec(statusText);

  return match ? Number(match[1]) * 1024 : null;
}
