/**
 * The dictation sheet's own reducer scenarios: the detent its facts rest at,
 * the settle Stop and the cap share, Clear's wipe, the append rule, the
 * footer's composition, the waveform's beat, and the countdown selector. They
 * share the dictation fixtures.
 */
import { DEFAULT_DICTATION_SETTINGS, RECORDING_LIMIT_MS, type Transcript } from "@/features/speech";
import {
  dictationFooter,
  dictationHasText,
  dictationRemainingMs,
  dictationWaveformBeat,
} from "../lib/dictation-reducer";
import { INITIAL, EMPTY_TRANSCRIPT, TRANSCRIPT, readyToSpeak } from "./dictation-fixtures";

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

    tester.send({ type: "final", sliceIndex: 0, text: "Bias" });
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

    tester.send({ type: "final", sliceIndex: 0, text: "Bias" });
    tester.send({ type: "sheet-peeked" });
    tester.send({ type: "draft" });

    expect(tester.getState()).toMatchObject({ phase: "listening", sheet: "peek" });
    expect(tester.getState().slices).toEqual([{ sliceIndex: 0, text: "Bias" }]);
  });

  test("the first final raises the sheet, and a later one never moves it", () => {
    const tester = listening();

    tester.send({ type: "final", sliceIndex: 0, text: "Bias" });

    expect(tester.getState()).toMatchObject({ phase: "listening", sheet: "full" });

    tester.send({ type: "sheet-peeked" });
    tester.send({ type: "final", sliceIndex: 1, text: "in silk" });

    expect(tester.getState()).toMatchObject({ phase: "listening", sheet: "peek" });
  });

  test("a final after a pre-text Stop raises the sheet at its peek", () => {
    const tester = listening();

    tester.send({ type: "stop-pressed" });

    expect(tester.getState()).toMatchObject({ phase: "finalizing", sheet: "hidden" });

    tester.send({ type: "final", sliceIndex: 0, text: "Bias" });

    expect(tester.getState()).toMatchObject({
      phase: "finalizing",
      sheet: "peek",
      slices: [{ sliceIndex: 0, text: "Bias" }],
    });
  });

  test("an append run's first final rises the peeked sheet back to full", () => {
    const tester = listening();

    tester.send({ type: "final", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    expect(tester.getState()).toMatchObject({
      phase: "settled",
      keptText: TRANSCRIPT.text,
      sheet: "full",
    });

    tester.send({ type: "start-pressed" });
    tester.send({ type: "engine-started", now: 2_000 });
    tester.send({ type: "sheet-peeked" });
    tester.send({ type: "final", sliceIndex: 0, text: "a wool coat" });

    expect(tester.getState()).toMatchObject({ phase: "listening", sheet: "full" });
  });
});

describe("the settle funnel", () => {
  test("Stop lands a live run exactly where the sixty-second cap does", () => {
    const stopped = listening();
    const capped = listening();
    const stoppedEffects = stopped.getEffects().length;
    const cappedEffects = capped.getEffects().length;

    stopped.send({ type: "final", sliceIndex: 0, text: "Bias" });
    capped.send({ type: "final", sliceIndex: 0, text: "Bias" });
    stopped.send({ type: "stop-pressed" });
    capped.send({ type: "limit-reached" });

    expect(stopped.getState()).toEqual(capped.getState());
    expect(stopped.getState()).toMatchObject({ phase: "finalizing", sheet: "full" });
    expect(stopped.getEffects().slice(stoppedEffects)).toEqual([{ type: "stop" }]);
    expect(capped.getEffects().slice(cappedEffects)).toEqual([]);

    stopped.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    capped.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });

    expect(stopped.getState()).toEqual(capped.getState());
    expect(stopped.getState()).toMatchObject({
      phase: "settled",
      transcript: TRANSCRIPT,
      sheet: "full",
    });
  });

  test("backgrounding is the one settle that peeks", () => {
    const tester = listening();

    tester.send({ type: "final", sliceIndex: 0, text: "Bias" });
    tester.send({ type: "backgrounded" });

    expect(tester.getState()).toMatchObject({ phase: "finalizing", sheet: "peek" });
    expect(tester.getEffects().slice(-1)).toEqual([{ type: "stop" }]);

    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });

    expect(tester.getState()).toMatchObject({ phase: "settled", sheet: "peek" });
  });

  test("backgrounding before any text keeps the hidden sheet until its first final raises it peeked", () => {
    const tester = listening();

    tester.send({ type: "backgrounded" });

    expect(tester.getState()).toMatchObject({ phase: "finalizing", sheet: "hidden" });

    tester.send({ type: "final", sliceIndex: 0, text: "Bias" });

    expect(tester.getState()).toMatchObject({ phase: "finalizing", sheet: "peek" });
  });

  test("Stop outside a live run declares nothing", () => {
    const tester = listening();

    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    const settled = tester.getState();
    const before = tester.getEffects().length;

    tester.send({ type: "stop-pressed" });

    expect(tester.getState()).toEqual(settled);
    expect(tester.getEffects().slice(before)).toEqual([]);
  });

  test("a Stop during activating returns a Continue run's kept text to settled where the sheet rests", () => {
    const tester = listening();

    tester.send({ type: "final", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    expect(tester.getState()).toMatchObject({ phase: "settled", sheet: "full" });

    tester.send({ type: "start-pressed" });
    const before = tester.getEffects().length;

    tester.send({ type: "stop-pressed" });

    expect(tester.getState()).toMatchObject({
      phase: "settled",
      keptText: TRANSCRIPT.text,
      slices: [],
      sheet: "full",
    });
    expect(tester.getEffects().slice(before)).toEqual([{ type: "cancel" }]);
  });

  test("a transcript that lands text without a final still rests the sheet peeked", () => {
    const tester = listening();

    tester.send({ type: "stop-pressed" });
    expect(tester.getState()).toMatchObject({ phase: "finalizing", sheet: "hidden" });

    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });

    expect(tester.getState()).toMatchObject({
      phase: "settled",
      sheet: "peek",
      keptText: TRANSCRIPT.text,
    });
    expect(dictationHasText(tester.getState())).toBe(true);
  });
});

describe("Clear", () => {
  test("Clear outside settled declares nothing and the run keeps going", () => {
    const live = listening();

    live.send({ type: "final", sliceIndex: 0, text: "Bias cut" });
    live.send({ type: "sheet-expanded" });
    const listeningState = live.getState();
    const beforeListening = live.getEffects().length;

    live.send({ type: "clear-pressed" });

    expect(live.getState()).toEqual(listeningState);
    expect(live.getEffects().slice(beforeListening)).toEqual([]);

    live.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });

    expect(live.getState()).toMatchObject({ phase: "settled", transcript: TRANSCRIPT });

    const settling = listening();

    settling.send({ type: "stop-pressed" });
    const finalizingState = settling.getState();
    const beforeFinalizing = settling.getEffects().length;

    settling.send({ type: "clear-pressed" });

    expect(settling.getState()).toEqual(finalizingState);
    expect(settling.getEffects().slice(beforeFinalizing)).toEqual([]);

    settling.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });

    expect(settling.getState()).toMatchObject({ phase: "settled", transcript: TRANSCRIPT });
  });

  test("Clear on a settled run wipes the kept text and closes the sheet without stopping", () => {
    const tester = listening();

    tester.send({ type: "final", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    expect(tester.getState()).toMatchObject({ phase: "settled", sheet: "full" });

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
});

describe("the append rule", () => {
  test("a start at settled keeps the text and the new run continues beneath it", () => {
    const tester = listening();

    tester.send({ type: "final", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    const before = tester.getEffects().length;

    tester.send({ type: "start-pressed" });

    expect(tester.getState()).toMatchObject({
      phase: "activating",
      transcript: TRANSCRIPT,
      slices: [],
      runId: 2,
      startedAt: null,
      elapsedMs: 0,
      sheet: "full",
    });
    expect(tester.getEffects().slice(before)).toEqual([
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);

    tester.send({ type: "engine-started", now: 2_000 });
    tester.send({ type: "final", sliceIndex: 0, text: "a wool coat" });

    expect(tester.getState().transcript).toBe(TRANSCRIPT);
    expect(tester.getState().slices).toEqual([{ sliceIndex: 0, text: "a wool coat" }]);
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

    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    tester.send({ type: "start-pressed" });
    tester.send({ type: "engine-started", now: 30_000 });

    expect(dictationRemainingMs(tester.getState())).toBe(RECORDING_LIMIT_MS);
  });
});

describe("the kept text", () => {
  test("two runs accumulate their text and the Transcript stays the last run's", () => {
    const tester = listening();

    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    tester.send({ type: "start-pressed" });
    tester.send({ type: "engine-started", now: 2_000 });
    tester.send({ type: "final", sliceIndex: 0, text: "a wool coat" });
    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: SECOND, now: 10_000 });

    expect(tester.getState().keptText).toBe("Bias cut in silk a wool coat");
    expect(tester.getState().transcript).toBe(SECOND);
    expect(tester.getState().sheet).toBe("full");
  });

  test("a mid-run failure keeps the settled text and drops only the failed run's finals", () => {
    const tester = listening();

    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    tester.send({ type: "start-pressed" });
    tester.send({ type: "engine-started", now: 2_000 });
    tester.send({ type: "final", sliceIndex: 0, text: "a wool" });
    const before = tester.getEffects().length;

    tester.send({ type: "failed", error: { stage: "engine", message: "The model stopped." } });

    expect(tester.getState()).toMatchObject({
      phase: "error",
      error: { stage: "engine", message: "The model stopped." },
      keptText: "Bias cut in silk",
      transcript: TRANSCRIPT,
      slices: [],
      sheet: "full",
    });
    expect(tester.getEffects().slice(before)).toEqual([{ type: "cancel" }]);
  });

  test("a silent Continue run keeps the kept text, leaves the sheet at its detent, and shows the notice", () => {
    const tester = listening();

    tester.send({ type: "final", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    expect(tester.getState()).toMatchObject({ phase: "settled", sheet: "full" });
    tester.send({ type: "start-pressed" });
    tester.send({ type: "engine-started", now: 2_000 });
    const before = tester.getEffects().length;

    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: EMPTY_TRANSCRIPT, now: 10_000 });

    expect(tester.getState()).toMatchObject({
      phase: "settled",
      keptText: TRANSCRIPT.text,
      slices: [],
      sheet: "full",
      notice: "nothing-heard",
      noticeUntil: 12_000,
    });
    expect(tester.getEffects().slice(before)).toEqual([{ type: "stop" }]);

    tester.send({ type: "tick", now: 12_000 });

    expect(tester.getState()).toMatchObject({ notice: null, noticeUntil: null });
  });

  test("a silent Continue run leaves a peeked sheet peeked, exactly as Stop leaves it", () => {
    const tester = listening();

    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    tester.send({ type: "start-pressed" });
    tester.send({ type: "engine-started", now: 2_000 });
    tester.send({ type: "sheet-peeked" });

    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: EMPTY_TRANSCRIPT, now: 20_000 });

    expect(tester.getState()).toMatchObject({
      phase: "settled",
      keptText: TRANSCRIPT.text,
      sheet: "peek",
      notice: "nothing-heard",
    });
  });
});

describe("the kept text's wipe", () => {
  function settled() {
    const tester = listening();

    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });

    return tester;
  }

  test("Clear wipes the accumulated kept text", () => {
    const tester = settled();

    tester.send({ type: "clear-pressed" });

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

describe("the footer's composition", () => {
  test("the phase chooses Stop, Continue and Clear, or nothing", () => {
    expect(dictationFooter(readyToSpeak().getState())).toBe("none");

    const tester = listening();

    expect(dictationFooter(tester.getState())).toBe("none");

    tester.send({ type: "draft" });

    expect(dictationFooter(tester.getState())).toBe("none");

    tester.send({ type: "final", sliceIndex: 0, text: "Bias cut" });

    expect(dictationFooter(tester.getState())).toBe("stop");

    tester.send({ type: "stop-pressed" });

    expect(dictationFooter(tester.getState())).toBe("none");

    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });

    expect(dictationFooter(tester.getState())).toBe("continue-clear");

    tester.send({ type: "start-pressed" });

    expect(dictationFooter(tester.getState())).toBe("stop");

    tester.send({ type: "failed", error: { stage: "engine", message: "The model stopped." } });

    expect(dictationFooter(tester.getState())).toBe("none");
  });

  test("the sheet has text when a final or the kept text says so", () => {
    const tester = listening();

    expect(dictationHasText(tester.getState())).toBe(false);

    tester.send({ type: "draft" });

    expect(dictationHasText(tester.getState())).toBe(false);

    tester.send({ type: "final", sliceIndex: 0, text: "Bias cut" });

    expect(dictationHasText(tester.getState())).toBe(true);

    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });

    expect(tester.getState().slices).toEqual([]);
    expect(dictationHasText(tester.getState())).toBe(true);
  });
});

describe("the waveform's beat", () => {
  test("there is no beat before a final holds the sheet", () => {
    const tester = listening();

    expect(dictationWaveformBeat(tester.getState())).toBeNull();

    tester.send({ type: "draft" });
    tester.send({ type: "draft" });

    expect(dictationWaveformBeat(tester.getState())).toBeNull();
  });

  test("the live beat counts drafts after the first final and stops at settle", () => {
    const tester = listening();

    tester.send({ type: "final", sliceIndex: 0, text: "Bias cut" });
    expect(dictationWaveformBeat(tester.getState())).toBe(0);

    tester.send({ type: "draft" });
    tester.send({ type: "draft" });
    expect(dictationWaveformBeat(tester.getState())).toBe(2);

    tester.send({ type: "stop-pressed" });
    expect(dictationWaveformBeat(tester.getState())).toBeNull();

    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    expect(dictationWaveformBeat(tester.getState())).toBeNull();
  });
});
