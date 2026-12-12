import {
  buildExtractionPrompt,
  buildExtractionSchema,
  llmOwnedFields,
  type BenchmarkRun,
} from "./benchmark";
import type {
  Candidates,
  ExtractError,
  ExtractionDrop,
  ExtractionRun,
  FieldDef,
} from "./contracts";
import { LLM_COMPLETION_SETTINGS } from "./llm-settings";
import { normalizeText } from "./normalizer";

/**
 * The LLM extractor's pure core. It owns the prose-schema prompt, the real
 * schema, and the deterministic completion settings, and turns one runtime
 * answer into a candidate set: given a transcript text and a field list, the
 * emitted Candidates (or the ExtractError that says why there are none) are
 * what a caller reads. The runtime itself is a narrow port — the Expo
 * adapter backs it with a llama.rn context, a suite with a fake — so the
 * decisions here run driver-free, with no native code and no microphone.
 */

/** One completion the extractor asks its runtime for: the shipping deterministic settings under the real schema. */
export type LlmCompletionRequest = typeof LLM_COMPLETION_SETTINGS & {
  messages: { role: "system" | "user"; content: string }[];
  json_schema: string;
  n_predict: number;
};

/** The phases one runtime completion measured, as the runtime reported them. */
export type LlmCompletionTimings = {
  /** Prefill time, in milliseconds. */
  promptMs: number;
  /** Tokens the runtime decoded. */
  predictedTokens: number;
  /** Decode time, in milliseconds. */
  predictedMs: number;
};

/** One runtime answer: its raw text, whether generation stopped at the cap, and its measured timings. */
export type LlmCompletionResult = {
  text: string;
  truncated: boolean;
  timings: LlmCompletionTimings;
};

/**
 * Whether a llama.rn completion stopped short of a finished answer. Its
 * `truncated` flag covers prompt truncation and context shift only; a
 * generation that hit the cap sets `stopped_limit`, and a full context sets
 * `context_full` — any of the three is a hard error, never a partial set.
 */
export function completionTruncated(result: {
  truncated: boolean;
  stopped_limit: number;
  context_full: boolean;
}): boolean {
  return result.truncated || Boolean(result.stopped_limit) || result.context_full;
}

/**
 * The runtime port beneath the extractor: an optional load that happens before
 * the completion's deadline starts, then one completion, answered or rejected.
 * The Expo adapter loads the model in `load`, so the first dictation after
 * launch does not spend its budget on the model's own load; a warm asks the
 * same port while the Dictation is still being spoken; a suite may omit it and
 * answer completions alone.
 */
export type LlmRuntime = {
  load?(): Promise<void>;
  complete(request: LlmCompletionRequest): Promise<LlmCompletionResult>;
};

/** The extractor the pipeline drives: a transcript and a field list in, one run record out. */
export type LlmExtractor = {
  /**
   * Asks the runtime's load port ahead of a completion, so the first
   * Dictation after launch spends its own duration on the model's load rather
   * than its stop. It never rejects: a load that fails answers nothing here,
   * and the extraction asks again at stop and records its own init-stage
   * failure, so warming never blocks a recording.
   */
  warm(): Promise<void>;
  extract(transcript: string, fields: readonly FieldDef[]): Promise<ExtractionRun>;
};

/** The time and token budget one extraction runs under, derived from the measured table. */
export type LlmBudget = {
  /** How long one completion may run, in milliseconds, prefill included. */
  budgetMs: number;
  /** The generation cap that budget affords at the measured decode rate. */
  generationCap: number;
};

/**
 * The measured prefill the shipping prompt plus a dictation transcript costs
 * on the target device, in milliseconds: the upper end of the benchmark
 * table's four-to-six-second range at its 31.8 tokens per second.
 */
const MEASURED_PREFILL_MS = 6_000;

/**
 * The measured decode the three short fields cost on the target device, in
 * milliseconds: the middle of the table's two-and-a-half-to-five-second decode
 * range at its 12.9 tokens per second.
 */
const MEASURED_DECODE_MS = 4_000;

/** The target device's measured decode rate, in tokens per second (G0, the 6 GB Redmi Note 13 4G). */
const MEASURED_DECODE_TOKENS_PER_SECOND = 12.9;

/**
 * The completion deadline the measured table affords, prefill included: six
 * seconds of prefill plus four of decode is about ten seconds. The
 * five-second readable target still governs when the review sheet reads; it
 * no longer sets the completion's deadline (`docs/adr/0007`).
 */
export const COMPLETION_DEADLINE_MS = MEASURED_PREFILL_MS + MEASURED_DECODE_MS;

/**
 * How far below the deadline's post-prefill affordance the generation cap
 * sits, so a slow run ends by the deadline and never at the cap's hard
 * truncation.
 */
const GENERATION_CAP_MARGIN = 0.8;

/**
 * The generation cap: the tokens the deadline leaves after the measured
 * prefill at the measured decode rate, held conservatively below that.
 */
const COMPLETION_GENERATION_CAP = Math.floor(
  ((COMPLETION_DEADLINE_MS - MEASURED_PREFILL_MS) / 1_000) *
    MEASURED_DECODE_TOKENS_PER_SECOND *
    GENERATION_CAP_MARGIN,
);

/**
 * The one budget definition the benchmark probe and the shipping extractor
 * read: the measured completion deadline and the generation cap its
 * post-prefill affordance buys. The benchmark measures its completion under
 * this cap, and the pipeline composes the extractor with this same object, so
 * the two never drift.
 */
export const DEFAULT_LLM_BUDGET: LlmBudget = {
  budgetMs: COMPLETION_DEADLINE_MS,
  generationCap: COMPLETION_GENERATION_CAP,
};

/**
 * The budget a benchmark run affords: the measured completion deadline, and
 * the token cap that deadline leaves after the run's measured prefill at its
 * measured decode rate, held below the affordance. A shortfall shrinks the
 * cap — fewer fields, never a longer deadline — and the cap clamps at zero.
 */
export function llmBudgetFromBenchmark(run: BenchmarkRun): LlmBudget {
  const decodeMs = Math.max(0, COMPLETION_DEADLINE_MS - run.promptMs);
  const affordance = (decodeMs / 1_000) * run.decodeTokensPerSecond;

  return {
    budgetMs: COMPLETION_DEADLINE_MS,
    generationCap: Math.floor(affordance * GENERATION_CAP_MARGIN),
  };
}

/** The one sentence a parse failure answers with. */
const PARSE_ERROR_MESSAGE = "The extraction did not answer with readable fields.";

/** The one sentence a truncated generation answers with: a partial answer is never a candidate set. */
const TRUNCATED_ERROR_MESSAGE = "The extraction ran out of room to finish.";

/** The one sentence a runtime failure without a message of its own answers with. */
const GENERATE_ERROR_MESSAGE = "The extraction could not finish.";

/** The one sentence a model that will not load answers with when the runtime names nothing. */
const LOAD_ERROR_MESSAGE = "The extraction model could not load.";

/** The one sentence an over-budget run answers with. */
const TIMEOUT_ERROR_MESSAGE = "The extraction ran out of time.";

/** Every stage an ExtractError can name. */
const EXTRACT_STAGES: readonly ExtractError["stage"][] = ["init", "generate", "parse", "timeout"];

/** Whether a thrown value already is an ExtractError — the adapter's init failure, or the timeout below. */
function isExtractError(value: unknown): value is ExtractError {
  if (typeof value !== "object" || value === null) return false;

  const { stage, message } = value as { stage?: unknown; message?: unknown };

  return (
    typeof stage === "string" &&
    EXTRACT_STAGES.includes(stage as ExtractError["stage"]) &&
    typeof message === "string"
  );
}

/** The explicit abstention the prompt asks for: dropped after generation, never stored. */
const ABSTENTION = "none";

/** One answer's reading: the candidates that survived, and every value dropped beside its reason. */
type ParsedAnswer = {
  candidates: Candidates;
  rejected: ExtractionDrop[];
};

/**
 * The candidate set a raw answer names, or undefined when the text is not a
 * readable field object. An abstained field — `none`, null, or blank — and a
 * key the rules pass owns are each dropped with their reason; a non-string
 * value on an LLM-owned field makes the whole answer unreadable.
 */
function candidatesFromText(text: string, fields: readonly FieldDef[]): ParsedAnswer | undefined {
  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return undefined;

  const owned = new Set(llmOwnedFields(fields).map((field) => field.key));
  const candidates: Candidates = {};
  const rejected: ExtractionDrop[] = [];

  for (const [key, value] of Object.entries(parsed)) {
    if (!owned.has(key)) {
      rejected.push({
        key,
        value: typeof value === "string" ? value : "",
        reason: "not-owned",
      });
      continue;
    }

    if (value === null) {
      rejected.push({ key, value: "", reason: "abstained" });
      continue;
    }

    if (typeof value !== "string") return undefined;

    const normalized = normalizeText(value);
    if (normalized === "" || normalized.toLowerCase() === ABSTENTION) {
      rejected.push({ key, value, reason: "abstained" });
      continue;
    }

    candidates[key] = value;
  }

  return { candidates, rejected };
}

/** One run record with its diagnostics defaulted: a phase that never ran measured nothing. */
function runRecord(parts: Partial<ExtractionRun> = {}): ExtractionRun {
  return {
    promptMs: 0,
    decodeTokensPerSecond: 0,
    rawAnswer: "",
    candidates: {},
    rejected: [],
    error: null,
    ...parts,
  };
}

/** The record's diagnostic fields from one completion's timings and raw text. */
function runEvidence(
  result: LlmCompletionResult,
): Pick<ExtractionRun, "promptMs" | "decodeTokensPerSecond" | "rawAnswer"> {
  const { promptMs, predictedTokens, predictedMs } = result.timings;

  return {
    promptMs,
    decodeTokensPerSecond: predictedMs > 0 ? (predictedTokens * 1_000) / predictedMs : 0,
    rawAnswer: result.text,
  };
}

/**
 * The extractor over one runtime, under one budget. Only LLM-owned fields
 * enter the schema and the prompt, so its candidate set and the rules pass's
 * stay disjoint by construction; a key the answer names outside that share
 * never emits and is recorded as dropped. A budget that affords no tokens
 * answers timeout without asking the runtime, and a completion that outruns
 * the budget answers the same — the caller's degradation path, never a
 * partial candidate set. Every answer is one run record, failure included.
 * `warm` asks only the load port, so a Dictation's own duration can pay for
 * the model's load; its failure is swallowed here and answers at stop.
 */
export function createLlmExtractor(runtime: LlmRuntime, budget: LlmBudget): LlmExtractor {
  return {
    async warm() {
      try {
        await runtime.load?.();
      } catch {
        // A warm that fails answers nothing: the extraction asks the load
        // again at stop and records its own init-stage failure.
      }
    },

    async extract(transcript, fields) {
      if (budget.budgetMs <= 0 || budget.generationCap <= 0) {
        return runRecord({ error: { stage: "timeout", message: TIMEOUT_ERROR_MESSAGE } });
      }

      const prompt = buildExtractionPrompt(fields, transcript);

      // The load happens outside the deadline: the first dictation after
      // launch keeps its whole completion budget instead of spending it on
      // the model's own load. A load failure is an init-stage record.
      try {
        await runtime.load?.();
      } catch (error) {
        if (isExtractError(error)) return runRecord({ error });

        return runRecord({
          error: {
            stage: "init",
            message: error instanceof Error && error.message ? error.message : LOAD_ERROR_MESSAGE,
          },
        });
      }

      let result;
      let timer: ReturnType<typeof setTimeout> | undefined;

      try {
        const timedOut = new Promise<never>((_resolve, reject) => {
          timer = setTimeout(
            () => reject({ stage: "timeout", message: TIMEOUT_ERROR_MESSAGE }),
            budget.budgetMs,
          );
        });

        result = await Promise.race([
          runtime.complete({
            ...LLM_COMPLETION_SETTINGS,
            messages: [
              { role: "system", content: prompt.system },
              { role: "user", content: prompt.transcript },
            ],
            json_schema: JSON.stringify(buildExtractionSchema(fields)),
            n_predict: budget.generationCap,
          }),
          timedOut,
        ]);
      } catch (error) {
        if (isExtractError(error)) return runRecord({ error });

        return runRecord({
          error: {
            stage: "generate",
            message:
              error instanceof Error && error.message ? error.message : GENERATE_ERROR_MESSAGE,
          },
        });
      } finally {
        if (timer !== undefined) clearTimeout(timer);
      }

      const evidence = runEvidence(result);

      if (result.truncated) {
        return runRecord({
          ...evidence,
          error: { stage: "generate", message: TRUNCATED_ERROR_MESSAGE },
        });
      }

      const parsed = candidatesFromText(result.text, fields);

      return parsed === undefined
        ? runRecord({ ...evidence, error: { stage: "parse", message: PARSE_ERROR_MESSAGE } })
        : runRecord({ ...evidence, candidates: parsed.candidates, rejected: parsed.rejected });
    },
  };
}
