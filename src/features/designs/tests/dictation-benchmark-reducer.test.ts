/**
 * The dictation reducer's LLM benchmark slice: the diagnostics strip's one
 * measured run. A press asks for exactly one run and never a second while one
 * is running; a completion lands only for the run in flight, so a result that
 * arrives after the visit closed arrives nowhere.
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
  peakRssBytes: 612_000_000,
};

const LATER_BENCHMARK: BenchmarkRun = { ...BENCHMARK, prefillTokensPerSecond: 180 };

describe("the LLM benchmark in the diagnostics strip", () => {
  test("a press starts one run and asks for exactly one benchmark effect", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-pressed" });

    expect(tester.getState()).toEqual({ ...INITIAL, benchmarkRunning: true });
    expect(tester.getEffects()).toEqual([{ type: "run-benchmark" }]);
  });

  test("a second press while a run is in flight asks for nothing", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "benchmark-pressed" });

    expect(tester.getState()).toEqual({ ...INITIAL, benchmarkRunning: true });
    expect(tester.getEffects()).toEqual([{ type: "run-benchmark" }]);
  });

  test("a completed run lands as the last benchmark and ends the run", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "benchmark-completed", run: BENCHMARK });

    expect(tester.getState()).toEqual({ ...INITIAL, lastBenchmark: BENCHMARK });

    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "benchmark-completed", run: LATER_BENCHMARK });

    expect(tester.getState()).toEqual({ ...INITIAL, lastBenchmark: LATER_BENCHMARK });
  });

  test("a failed run ends the run, keeps the last benchmark, and shows its sentence", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "benchmark-completed", run: BENCHMARK });
    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "benchmark-failed", message: "The benchmark could not run." });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      lastBenchmark: BENCHMARK,
      benchmarkError: "The benchmark could not run.",
    });
  });

  test("a press clears the previous failure", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "benchmark-failed", message: "The benchmark could not run." });
    tester.send({ type: "benchmark-pressed" });

    expect(tester.getState()).toEqual({ ...INITIAL, benchmarkRunning: true });
  });

  test("a late completion after the visit closed arrives nowhere", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "visit-closed" });
    tester.send({ type: "benchmark-completed", run: BENCHMARK });

    expect(tester.getState()).toEqual(INITIAL);
  });

  test("an outcome with no run in flight changes nothing", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-completed", run: BENCHMARK });
    tester.send({ type: "benchmark-failed", message: "The benchmark could not run." });

    expect(tester.getState()).toEqual(INITIAL);
    expect(tester.getEffects()).toEqual([]);
  });
});
