/**
 * The dictation sheet's own reducer scenarios: the detent its facts rest at,
 * the settle Keep and the cap share, Clear's wipe, the append rule, and the
 * countdown selector. They share the dictation fixtures.
 */
import { DEFAULT_DICTATION_SETTINGS, RECORDING_LIMIT_MS, type Transcript } from "@/features/speech";
import { dictationRemainingMs } from "../lib/dictation-reducer";
import { INITIAL, TRANSCRIPT, readyToSpeak } from "./dictation-fixtures";

const SECOND: Transcript = {
  text: "a wool coat",
  segments: [{ text: "a wool coat", t0: 0, t1: 900, sliceIndex: 0 }],
  language: "en",
  audioMs: 9_000,
  finalizeMs: 800,
};

function listening() {
  const tester = readyToSpeak();

  tester.send({ type: "start-pressed" });
  tester.send({ type: "engine-started", now: 1_000 });

  return tester;
}

describe("the dictation sheet's detent", () => {
  test("the sheet starts hidden and the two facts move the detent it rests at", () => {
    const tester = listening();

    expect(tester.getState().sheet).toBe("hidden");

    tester.send({ type: "provisional", sliceIndex: 0, text: "Bias" });
    tester.send({ type: "sheet-expanded" });

    expect(tester.getState()).toMatchObject({ phase: "listening", sheet: "full" });

    const before = tester.getEffects().length;

    tester.send({ type: "sheet-peeked" });
    expect(tester.getState()).toMatchObject({ phase: "listening", sheet: "peek" });

    tester.send({ type: "sheet-expanded" });
    expect(tester.getState()).toMatchObject({ phase: "listening", sheet: "full" });
    expect(tester.getEffects().slice(before)).toEqual([]);
  });

  test("peeking never ends the run", () => {
    const tester = listening();

    tester.send({ type: "provisional", sliceIndex: 0, text: "Bias" });
    tester.send({ type: "sheet-peeked" });
    tester.send({ type: "provisional", sliceIndex: 0, text: "Bias cut" });

    expect(tester.getState()).toMatchObject({ phase: "listening", sheet: "peek" });
    expect(tester.getState().slices).toEqual([{ sliceIndex: 0, text: "Bias cut", final: false }]);
  });
});

describe("the settle funnel", () => {
  test("Keep lands a live run exactly where the sixty-second cap does", () => {
    const kept = listening();
    const capped = listening();
    const keptEffects = kept.getEffects().length;
    const cappedEffects = capped.getEffects().length;

    kept.send({ type: "keep-pressed" });
    capped.send({ type: "limit-reached" });

    expect(kept.getState()).toEqual(capped.getState());
    expect(kept.getState()).toMatchObject({ phase: "finalizing", sheet: "peek" });
    expect(kept.getEffects().slice(keptEffects)).toEqual([{ type: "stop" }]);
    expect(capped.getEffects().slice(cappedEffects)).toEqual([]);

    kept.send({ type: "transcript", transcript: TRANSCRIPT });
    capped.send({ type: "transcript", transcript: TRANSCRIPT });

    expect(kept.getState()).toEqual(capped.getState());
    expect(kept.getState()).toMatchObject({
      phase: "settled",
      transcript: TRANSCRIPT,
      sheet: "peek",
    });
  });

  test("Keep outside a live run declares nothing", () => {
    const tester = listening();

    tester.send({ type: "transcript", transcript: TRANSCRIPT });
    const settled = tester.getState();
    const before = tester.getEffects().length;

    tester.send({ type: "keep-pressed" });

    expect(tester.getState()).toEqual(settled);
    expect(tester.getEffects().slice(before)).toEqual([]);
  });
});

describe("Clear", () => {
  test("Clear on a live run stops it, wipes every word, and closes the sheet", () => {
    const tester = listening();

    tester.send({ type: "provisional", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "sheet-expanded" });
    const before = tester.getEffects().length;

    tester.send({ type: "clear-pressed" });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      readiness: "ready",
      permission: "granted",
      runId: 1,
    });
    expect(tester.getEffects().slice(before)).toEqual([{ type: "cancel" }]);

    tester.send({ type: "transcript", transcript: TRANSCRIPT });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      readiness: "ready",
      permission: "granted",
      runId: 1,
    });
  });

  test("Clear on a settled run wipes the kept text and closes the peeked sheet without stopping", () => {
    const tester = listening();

    tester.send({ type: "keep-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT });
    expect(tester.getState()).toMatchObject({ phase: "settled", sheet: "peek" });

    const before = tester.getEffects().length;

    tester.send({ type: "clear-pressed" });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      readiness: "ready",
      permission: "granted",
      runId: 1,
    });
    expect(tester.getEffects().slice(before)).toEqual([]);
  });

  test("Clear during the final settle cancels and discards the answer", () => {
    const tester = listening();

    tester.send({ type: "stop-pressed" });
    const before = tester.getEffects().length;

    tester.send({ type: "clear-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      readiness: "ready",
      permission: "granted",
      runId: 1,
    });
    expect(tester.getEffects().slice(before)).toEqual([{ type: "cancel" }]);
  });
});

describe("the append rule", () => {
  test("a start at settled keeps the text and the new run continues beneath it", () => {
    const tester = listening();

    tester.send({ type: "provisional", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "keep-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT });
    const before = tester.getEffects().length;

    tester.send({ type: "start-pressed" });

    expect(tester.getState()).toMatchObject({
      phase: "activating",
      transcript: TRANSCRIPT,
      slices: [],
      runId: 2,
      startedAt: null,
      elapsedMs: 0,
      sheet: "peek",
    });
    expect(tester.getEffects().slice(before)).toEqual([
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);

    tester.send({ type: "engine-started", now: 2_000 });
    tester.send({ type: "provisional", sliceIndex: 0, text: "a wool coat" });

    expect(tester.getState().transcript).toBe(TRANSCRIPT);
    expect(tester.getState().slices).toEqual([
      { sliceIndex: 0, text: "a wool coat", final: false },
    ]);
  });
});

describe("the countdown", () => {
  test("a run reads sixty seconds at its start and drains to zero by its cap", () => {
    const tester = readyToSpeak();

    tester.send({ type: "start-pressed" });
    expect(dictationRemainingMs(tester.getState())).toBe(RECORDING_LIMIT_MS);

    tester.send({ type: "engine-started", now: 1_000 });
    expect(dictationRemainingMs(tester.getState())).toBe(RECORDING_LIMIT_MS);

    tester.send({ type: "tick", now: 31_000 });
    expect(dictationRemainingMs(tester.getState())).toBe(30_000);

    tester.send({ type: "tick", now: 60_999 });
    expect(dictationRemainingMs(tester.getState())).toBe(1);

    tester.send({ type: "tick", now: 61_000 });
    expect(dictationRemainingMs(tester.getState())).toBe(0);

    tester.send({ type: "tick", now: 70_000 });
    expect(dictationRemainingMs(tester.getState())).toBe(0);
  });

  test("the next run owns its own sixty seconds", () => {
    const tester = listening();

    tester.send({ type: "tick", now: 21_000 });
    expect(dictationRemainingMs(tester.getState())).toBe(40_000);

    tester.send({ type: "keep-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT });
    tester.send({ type: "start-pressed" });
    tester.send({ type: "engine-started", now: 30_000 });

    expect(dictationRemainingMs(tester.getState())).toBe(RECORDING_LIMIT_MS);
  });
});

describe("the kept text", () => {
  test("two runs accumulate their text and the Transcript stays the last run's", () => {
    const tester = listening();

    tester.send({ type: "keep-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT });
    tester.send({ type: "start-pressed" });
    tester.send({ type: "engine-started", now: 2_000 });
    tester.send({ type: "provisional", sliceIndex: 0, text: "a wool coat" });
    tester.send({ type: "keep-pressed" });
    tester.send({ type: "transcript", transcript: SECOND });

    expect(tester.getState().keptText).toBe("Bias cut in silk a wool coat");
    expect(tester.getState().transcript).toBe(SECOND);
  });

  test("a mid-run failure keeps the settled text and drops only the failed run's drafts", () => {
    const tester = listening();

    tester.send({ type: "keep-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT });
    tester.send({ type: "start-pressed" });
    tester.send({ type: "engine-started", now: 2_000 });
    tester.send({ type: "provisional", sliceIndex: 0, text: "a wool" });
    const before = tester.getEffects().length;

    tester.send({ type: "failed", error: { stage: "engine", message: "The model stopped." } });

    expect(tester.getState()).toMatchObject({
      phase: "error",
      error: { stage: "engine", message: "The model stopped." },
      keptText: "Bias cut in silk",
      transcript: TRANSCRIPT,
      slices: [],
      sheet: "peek",
    });
    expect(tester.getEffects().slice(before)).toEqual([{ type: "cancel" }]);
  });
});

describe("the kept text's wipe", () => {
  function settled() {
    const tester = listening();

    tester.send({ type: "keep-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT });

    return tester;
  }

  test("Clear wipes the accumulated kept text", () => {
    const tester = settled();

    tester.send({ type: "clear-pressed" });

    expect(tester.getState().keptText).toBe("");
  });

  test("a silent press wipes the accumulated kept text", () => {
    const tester = settled();

    tester.send({ type: "start-pressed" });
    tester.send({ type: "engine-started", now: 2_000 });
    tester.send({ type: "silence", now: 7_000 });

    expect(tester.getState().keptText).toBe("");
  });

  test("a pre-flight failure wipes the accumulated kept text", () => {
    const tester = settled();

    tester.send({ type: "start-pressed" });
    tester.send({ type: "failed", error: { stage: "audio", message: "The microphone is busy." } });

    expect(tester.getState()).toMatchObject({ phase: "error", keptText: "" });
  });

  test("the visit's end wipes the accumulated kept text", () => {
    const tester = settled();

    tester.send({ type: "visit-closed" });

    expect(tester.getState()).toEqual(INITIAL);
  });
});
