import { File } from "expo-file-system";
import { initLlama } from "llama.rn";
import {
  BENCHMARK_GENERATION_CAP,
  benchmarkRunFromTimings,
  buildBenchmarkPrompt,
  buildExtractionSchema,
  parsePeakRssBytes,
  type LlmBenchmark,
} from "./benchmark";
import { LLM_COMPLETION_SETTINGS, LLM_CONTEXT_SETTINGS } from "./llm-settings";

/** The process's own status file; Android's `VmHWM` line is its peak RSS. */
const PROCESS_STATUS = "file:///proc/self/status";

/** The process's peak RSS now, or null where the platform serves no status file. */
async function peakRssBytes(): Promise<number | null> {
  try {
    return parsePeakRssBytes(await new File(PROCESS_STATUS).text());
  } catch {
    return null;
  }
}

/**
 * The app's LLM benchmark: one real llama.rn context per run, created with
 * the shipping settings over the downloaded model file, one completion under
 * the real schema, and the context released before the run answers. The
 * timings are the runtime's own; the peak RSS is the process's absolute
 * high-water mark read once after the completion. Failures reject — the
 * diagnostics surface shows its one sentence. Device-only: Jest never imports
 * this file.
 */
export function createExpoLlmBenchmark(modelPath: string): LlmBenchmark {
  return {
    async run(fields) {
      const context = await initLlama({ model: modelPath, ...LLM_CONTEXT_SETTINGS });

      try {
        const prompt = buildBenchmarkPrompt(fields);
        const result = await context.completion({
          messages: [
            { role: "system", content: prompt.system },
            { role: "user", content: prompt.transcript },
          ],
          json_schema: JSON.stringify(buildExtractionSchema(fields)),
          n_predict: BENCHMARK_GENERATION_CAP,
          ...LLM_COMPLETION_SETTINGS,
        });
        const peakRss = await peakRssBytes();

        return benchmarkRunFromTimings(
          {
            promptTokens: result.timings.prompt_n,
            promptMs: result.timings.prompt_ms,
            predictedTokens: result.timings.predicted_n,
            predictedMs: result.timings.predicted_ms,
          },
          {
            settings: { context: LLM_CONTEXT_SETTINGS, completion: LLM_COMPLETION_SETTINGS },
            fieldKeys: fields
              .filter((field) => field.authority === "llm")
              .map((field) => field.key),
            peakRssBytes: peakRss,
          },
        );
      } finally {
        await context.release().catch(() => {});
      }
    },
  };
}
