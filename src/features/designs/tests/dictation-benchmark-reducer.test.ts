/**
 * The dictation reducer's LLM benchmark slice: the diagnostics strip's one
 * measured run. A press asks for exactly one run and never a second while one
 * is running; a completion lands only for the run in flight whose id it
 * carries, so a result orphaned by the visit closing can never land on a
 * later press.
 */
import type { BenchmarkRun } from "@/features/pipeline";
import { INITIAL, dictation } from "./dictation-fixtures";

const BENCHMARK: BenchmarkRun = {
  promptTokens: 100,
  promptMs: 500,
  prefillTokensPerSecond: 200,
  predictedTokens: 40,
  predictedMs: 2_000,
  decodeTokensPerSecond: 20,
  context: { n_ctx: 2048, n_parallel: 1, n_gpu_layers: 0, n_threads: 4, use_mmap: true },
  completion: { enable_thinking: false, temperature: 0, top_k: 1, seed: 42 },
  fieldKeys: ["silhouette", "neckline", "sleeveType"],
  peakRssBytes: 612_000_000,
};

const LATER_BENCHMARK: BenchmarkRun = { ...BENCHMARK, prefillTokensPerSecond: 180 };

describe("the LLM benchmark in the diagnostics strip", () => {
  test("a press starts one run and asks for exactly one benchmark effect", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-pressed" });

    expect(tester.getState()).toEqual({ ...INITIAL, benchmarkRunning: true, benchmarkRunId: 1 });
    expect(tester.getEffects()).toEqual([{ type: "run-benchmark", runId: 1 }]);
  });

  test("a second press while a run is in flight asks for nothing", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "benchmark-pressed" });

    expect(tester.getState()).toEqual({ ...INITIAL, benchmarkRunning: true, benchmarkRunId: 1 });
    expect(tester.getEffects()).toEqual([{ type: "run-benchmark", runId: 1 }]);
  });

  test("a completed run lands as the last benchmark and ends the run", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "benchmark-completed", run: BENCHMARK, runId: 1 });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      benchmarkRunId: 1,
      lastBenchmark: BENCHMARK,
    });

    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "benchmark-completed", run: LATER_BENCHMARK, runId: 2 });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      benchmarkRunId: 2,
      lastBenchmark: LATER_BENCHMARK,
    });
  });

  test("a failed run ends the run, keeps the last benchmark, and shows its sentence", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "benchmark-completed", run: BENCHMARK, runId: 1 });
    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "benchmark-failed", message: "The benchmark could not run.", runId: 2 });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      benchmarkRunId: 2,
      lastBenchmark: BENCHMARK,
      benchmarkError: "The benchmark could not run.",
    });
  });

  test("a press clears the previous failure", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "benchmark-failed", message: "The benchmark could not run.", runId: 1 });
    tester.send({ type: "benchmark-pressed" });

    expect(tester.getState()).toEqual({ ...INITIAL, benchmarkRunning: true, benchmarkRunId: 2 });
  });

  test("a late completion after the visit closed arrives nowhere", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "visit-closed" });
    tester.send({ type: "benchmark-completed", run: BENCHMARK, runId: 1 });

    expect(tester.getState()).toEqual({ ...INITIAL, benchmarkRunId: 1 });
  });

  test("a stale outcome neither lands nor clears a run started after the visit closed", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "visit-closed" });
    tester.send({ type: "benchmark-pressed" });

    expect(tester.getState()).toEqual({ ...INITIAL, benchmarkRunning: true, benchmarkRunId: 2 });
    expect(tester.getEffects()).toContainEqual({ type: "run-benchmark", runId: 2 });

    tester.send({ type: "benchmark-completed", run: LATER_BENCHMARK, runId: 1 });
    tester.send({ type: "benchmark-failed", message: "The benchmark could not run.", runId: 1 });

    expect(tester.getState()).toEqual({ ...INITIAL, benchmarkRunning: true, benchmarkRunId: 2 });

    tester.send({ type: "benchmark-completed", run: BENCHMARK, runId: 2 });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      benchmarkRunId: 2,
      lastBenchmark: BENCHMARK,
    });
  });

  test("an outcome with no run in flight changes nothing", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-completed", run: BENCHMARK, runId: 0 });
    tester.send({ type: "benchmark-failed", message: "The benchmark could not run.", runId: 0 });

    expect(tester.getState()).toEqual(INITIAL);
    expect(tester.getEffects()).toEqual([]);
  });
});
