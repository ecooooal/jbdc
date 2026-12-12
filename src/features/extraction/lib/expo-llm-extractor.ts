import { initLlama } from "llama.rn";
import type { ExtractError } from "./contracts";
import {
  completionTruncated,
  createLlmExtractor,
  type LlmBudget,
  type LlmExtractor,
  type LlmRuntime,
} from "./llm-extractor";
import { runtimeCompletionRequest } from "./llm-runtime-request";
import { LLM_CONTEXT_SETTINGS } from "./llm-settings";

/** The one sentence a model that will not load answers with. */
const INIT_ERROR_MESSAGE = "The extraction model could not load.";

/** The extractor plus the release its resident context needs. */
export type ExpoLlmExtractor = LlmExtractor & {
  release(): Promise<void>;
};

/**
 * The app's LLM extractor: one llama.rn context, created with the shipping
 * settings over the downloaded model file on its first load — a warm from the
 * dictation sheet's open or an extraction's own load — and held until
 * `release()`, behind the pure core's runtime port. The completion translates
 * the core's request into the runtime's own dialect — the real schema moves
 * into `response_format`, the field the runtime reads to build its grammar —
 * and answers its text with the truncation flag the hard error reads. A
 * context that will not load answers an init-stage ExtractError the core
 * passes through; a failed warm resets the
 * context promise, so the extraction at stop asks again. Device-only: Jest
 * never imports this file.
 */
export function createExpoLlmExtractor(modelPath: string, budget: LlmBudget): ExpoLlmExtractor {
  let contextPromise: ReturnType<typeof initLlama> | null = null;

  const ensureContext = () => {
    contextPromise ??= initLlama({ model: modelPath, ...LLM_CONTEXT_SETTINGS }).catch(() => {
      contextPromise = null;

      throw { stage: "init", message: INIT_ERROR_MESSAGE } satisfies ExtractError;
    });

    return contextPromise;
  };

  const runtime: LlmRuntime = {
    // The model's load runs before the completion deadline starts, so the
    // first dictation after launch keeps its whole budget; the sheet's open
    // asks the same port early so the load fits inside the Dictation itself.
    async load() {
      await ensureContext();
    },

    async complete(request) {
      const context = await ensureContext();
      const result = await context.completion(runtimeCompletionRequest(request));

      return {
        text: result.content,
        truncated: completionTruncated(result),
        timings: {
          promptMs: result.timings.prompt_ms,
          predictedTokens: result.timings.predicted_n,
          predictedMs: result.timings.predicted_ms,
        },
      };
    },
  };

  const extractor = createLlmExtractor(runtime, budget);

  return {
    warm: () => extractor.warm(),
    extract: (transcript, fields) => extractor.extract(transcript, fields),
    async release() {
      const pending = contextPromise;
      contextPromise = null;

      if (!pending) return;

      const context = await pending.catch(() => null);
      await context?.release().catch(() => {});
    },
  };
}
