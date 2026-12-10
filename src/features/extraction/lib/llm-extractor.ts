import {
  BENCHMARK_GENERATION_CAP,
  buildExtractionPrompt,
  buildExtractionSchema,
  llmOwnedFields,
} from "./benchmark";
import type { Candidates, ExtractError, FieldDef } from "./contracts";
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

/** One runtime answer: its raw text, and whether generation stopped at the cap. */
export type LlmCompletionResult = {
  text: string;
  truncated: boolean;
};

/** The runtime port beneath the extractor: one completion, answered or rejected. */
export type LlmRuntime = {
  complete(request: LlmCompletionRequest): Promise<LlmCompletionResult>;
};

/** What one extraction answers: the candidate set, or the failure that replaced it. */
export type ExtractOutcome = { candidates: Candidates } | { error: ExtractError };

/** The extractor the pipeline drives: a transcript and a field list in, an outcome out. */
export type LlmExtractor = {
  extract(transcript: string, fields: readonly FieldDef[]): Promise<ExtractOutcome>;
};

/** The one sentence a parse failure answers with. */
const PARSE_ERROR_MESSAGE = "The extraction did not answer with readable fields.";

/** The one sentence a truncated generation answers with: a partial answer is never a candidate set. */
const TRUNCATED_ERROR_MESSAGE = "The extraction ran out of room to finish.";

/** The one sentence a runtime failure without a message of its own answers with. */
const GENERATE_ERROR_MESSAGE = "The extraction could not finish.";

/** The explicit abstention the prompt asks for: dropped after generation, never stored. */
const ABSTENTION = "none";

/**
 * The candidate set a raw answer names, or undefined when the text is not a
 * readable field object. An abstained field — `none`, null, or blank — is
 * dropped; a non-string value makes the whole answer unreadable.
 */
function candidatesFromText(text: string, fields: readonly FieldDef[]): Candidates | undefined {
  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return undefined;

  const owned = new Set(llmOwnedFields(fields).map((field) => field.key));
  const candidates: Candidates = {};

  for (const [key, value] of Object.entries(parsed)) {
    if (!owned.has(key) || value === null) continue;
    if (typeof value !== "string") return undefined;

    const normalized = normalizeText(value);
    if (normalized === "" || normalized.toLowerCase() === ABSTENTION) continue;

    candidates[key] = value;
  }

  return candidates;
}

/**
 * The extractor over one runtime. Only LLM-owned fields enter the schema and
 * the prompt, so its candidate set and the rules pass's stay disjoint by
 * construction; a key the answer names outside that share never emits.
 */
export function createLlmExtractor(runtime: LlmRuntime): LlmExtractor {
  return {
    async extract(transcript, fields) {
      const prompt = buildExtractionPrompt(fields, transcript);
      let result;

      try {
        result = await runtime.complete({
          ...LLM_COMPLETION_SETTINGS,
          messages: [
            { role: "system", content: prompt.system },
            { role: "user", content: prompt.transcript },
          ],
          json_schema: JSON.stringify(buildExtractionSchema(fields)),
          n_predict: BENCHMARK_GENERATION_CAP,
        });
      } catch (error) {
        return {
          error: {
            stage: "generate",
            message:
              error instanceof Error && error.message ? error.message : GENERATE_ERROR_MESSAGE,
          },
        };
      }

      if (result.truncated) {
        return { error: { stage: "generate", message: TRUNCATED_ERROR_MESSAGE } };
      }

      const candidates = candidatesFromText(result.text, fields);

      return candidates === undefined
        ? { error: { stage: "parse", message: PARSE_ERROR_MESSAGE } }
        : { candidates };
    },
  };
}
