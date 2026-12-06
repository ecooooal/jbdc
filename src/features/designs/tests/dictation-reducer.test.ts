import {
  DEFAULT_DICTATION_SETTINGS,
  type BenchmarkRow,
  type DictationRun,
} from "@/features/speech";
import { dictationCaption, type DictationState } from "../lib/dictation-reducer";
import { INITIAL, TRANSCRIPT, dictation, readyToSpeak } from "./dictation-fixtures";

const RUN: DictationRun = {
  audioMs: 15_000,
  activationMs: 400,
  firstSpeechMs: 600,
  finalizeMs: 1_800,
  draftCount: 3,
  sliceCount: 2,
  sliceEndReasons: ["silence", "end_of_stream"],
  rawFinalCharacters: 16,
  rawFinalPreview: "Bias cut in silk",
  settings: { drafts: true, maxSliceSeconds: 15, audioSource: 6, minAvgLogprob: null },
};

const LATER_RUN: DictationRun = {
  ...RUN,
  audioMs: 30_000,
  finalizeMs: 2_100,
  draftCount: 7,
  sliceCount: 3,
  sliceEndReasons: ["max_speech", "silence", "end_of_stream"],
};

const BENCH_ROWS: readonly BenchmarkRow[] = [
  { model: "q8_0", encodeMs: 1_200, decodeMs: 2_400, batchMs: 300, promptMs: 100 },
  { model: "f16", encodeMs: 1_100, decodeMs: 2_200, batchMs: 320, promptMs: 120 },
];

function listening() {
  const tester = readyToSpeak();

  tester.send({ type: "start-pressed" });
  tester.send({ type: "engine-started", now: 1_000 });

  return tester;
}

const LISTENING: DictationState = {
  ...INITIAL,
  phase: "listening",
  runId: 1,
  readiness: "ready",
  permission: "granted",
  startedAt: 1_000,
};

describe("dictation availability", () => {
  test("a ready Voice Feature asks for the microphone and prepares the engine on open", () => {
    const tester = dictation();

    tester.send({ type: "readiness-changed", ready: true });

    expect(tester.getState()).toEqual({ ...INITIAL, readiness: "ready" });
    expect(tester.getEffects()).toEqual([{ type: "request-permission" }, { type: "prepare" }]);
  });

  test("a missing Voice Feature is unavailable and never asks for the microphone", () => {
    const tester = dictation();

    tester.send({ type: "readiness-changed", ready: false });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      readiness: "missing",
      phase: "unavailable",
    });
    expect(dictationCaption(tester.getState())).toBe("Voice not ready");
    expect(tester.getEffects()).toEqual([]);
  });

  test("pressing the missing-model caption opens the Voice Feature screen", () => {
    const tester = dictation();

    tester.send({ type: "readiness-changed", ready: false });
    tester.send({ type: "start-pressed" });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      readiness: "missing",
      phase: "unavailable",
    });
    expect(tester.getEffects()).toEqual([{ type: "open-voice-feature" }]);
  });

  test("a denied microphone reads as the permission caption and opens the system settings", () => {
    const tester = dictation();

    tester.send({ type: "readiness-changed", ready: true });
    tester.send({ type: "permission-changed", granted: false });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      readiness: "ready",
      permission: "denied",
      phase: "unavailable",
    });
    expect(dictationCaption(tester.getState())).toBe("Microphone off");

    tester.send({ type: "start-pressed" });

    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "open-settings" },
    ]);
    expect(tester.getState()).toEqual({
      ...INITIAL,
      readiness: "ready",
      permission: "denied",
      phase: "unavailable",
    });
  });
});

describe("dictation recording", () => {
  test("the control reads Starting… until the engine reports the microphone open", () => {
    const tester = readyToSpeak();

    tester.send({ type: "start-pressed" });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      phase: "activating",
      readiness: "ready",
      permission: "granted",
      runId: 1,
    });
    expect(dictationCaption(tester.getState())).toBe("Starting…");
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);

    tester.send({ type: "engine-started", now: 1_000 });

    expect(tester.getState()).toEqual(LISTENING);
    expect(dictationCaption(tester.getState())).toBe("Tap to stop");
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);
  });

  test("a draft rewrites the open slice in place and a final keeps its text", () => {
    const tester = listening();

    tester.send({ type: "provisional", sliceIndex: 0, text: "Bias" });
    tester.send({ type: "provisional", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "provisional", sliceIndex: 1, text: "in silk" });

    expect(tester.getState().slices).toEqual([
      { sliceIndex: 0, text: "Bias cut", final: true },
      { sliceIndex: 1, text: "in silk", final: false },
    ]);
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);
  });

  test("stop finalizes and the settled Transcript replaces the drafts", () => {
    const tester = listening();

    tester.send({ type: "provisional", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "stop-pressed" });

    expect(tester.getState()).toMatchObject({ phase: "finalizing" });
    expect(dictationCaption(tester.getState())).toBe("Transcribing…");
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
      { type: "stop" },
    ]);

    tester.send({ type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      phase: "settled",
      readiness: "ready",
      permission: "granted",
      transcript: TRANSCRIPT,
      startedAt: 1_000,
      elapsedMs: 0,
      runId: 1,
    });
  });

  test("a new recording clears the settled Transcript when it starts", () => {
    const tester = listening();

    tester.send({ type: "transcript", transcript: TRANSCRIPT });
    tester.send({ type: "start-pressed" });

    expect(tester.getState()).toMatchObject({
      phase: "activating",
      transcript: null,
      slices: [],
    });
  });

  test("the sixty-second limit finalizes without declaring another stop", () => {
    const tester = listening();

    tester.send({ type: "limit-reached" });

    expect(tester.getState()).toMatchObject({ phase: "finalizing" });
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);

    tester.send({ type: "transcript", transcript: TRANSCRIPT });

    expect(tester.getState()).toMatchObject({ phase: "settled", transcript: TRANSCRIPT });
  });

  test("backgrounding while the microphone opens returns the band to idle", () => {
    const tester = readyToSpeak();

    tester.send({ type: "start-pressed" });
    tester.send({ type: "backgrounded" });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      readiness: "ready",
      permission: "granted",
      runId: 2,
    });
    expect(dictationCaption(tester.getState())).toBe("Tap to speak");
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
      { type: "cancel" },
    ]);
  });

  test("a start pressed after backgrounding while activating is accepted", () => {
    const tester = readyToSpeak();

    tester.send({ type: "start-pressed" });
    tester.send({ type: "backgrounded" });
    tester.send({ type: "start-pressed" });

    expect(tester.getState()).toMatchObject({ phase: "activating", runId: 3 });
    expect(tester.getEffects().filter((effect) => effect.type === "start")).toEqual([
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);
  });

  test("backgrounding stops and settles the text it heard", () => {
    const tester = listening();

    tester.send({ type: "provisional", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "backgrounded" });

    expect(tester.getState()).toMatchObject({ phase: "finalizing" });
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
      { type: "stop" },
    ]);

    tester.send({ type: "transcript", transcript: TRANSCRIPT });

    expect(tester.getState()).toMatchObject({ phase: "settled", transcript: TRANSCRIPT });
  });
});

describe("dictation clearing", () => {
  test("the ✕ cancels a live recording and a late Transcript is ignored", () => {
    const tester = listening();

    tester.send({ type: "provisional", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "cleared" });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      readiness: "ready",
      permission: "granted",
      runId: 1,
    });
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
      { type: "cancel" },
    ]);

    tester.send({ type: "transcript", transcript: TRANSCRIPT });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      readiness: "ready",
      permission: "granted",
      runId: 1,
    });
  });

  test("the ✕ during the final settle cancels and discards the answer", () => {
    const tester = listening();

    tester.send({ type: "stop-pressed" });
    tester.send({ type: "cleared" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      readiness: "ready",
      permission: "granted",
      runId: 1,
    });
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
      { type: "stop" },
      { type: "cancel" },
    ]);
  });

  test("the ✕ clears a settled Transcript without stopping the microphone", () => {
    const tester = listening();

    tester.send({ type: "transcript", transcript: TRANSCRIPT });
    tester.send({ type: "cleared" });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      readiness: "ready",
      permission: "granted",
      runId: 1,
    });
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);
  });

  test("a silent press leaves no Transcript and says Nothing heard for two seconds", () => {
    const tester = listening();

    tester.send({ type: "silence", now: 10_000 });

    expect(tester.getState()).toMatchObject({
      phase: "idle",
      transcript: null,
      slices: [],
      notice: "nothing-heard",
      noticeUntil: 12_000,
    });
    expect(dictationCaption(tester.getState())).toBe("Nothing heard");

    tester.send({ type: "tick", now: 11_999 });
    expect(tester.getState()).toMatchObject({ notice: "nothing-heard" });

    tester.send({ type: "tick", now: 12_000 });
    expect(tester.getState()).toMatchObject({ notice: null, noticeUntil: null });
    expect(dictationCaption(tester.getState())).toBe("Tap to speak");
  });

  test("leaving Edit stops, discards, and releases the services", () => {
    const live = listening();

    live.send({ type: "provisional", sliceIndex: 0, text: "Bias cut" });
    live.send({ type: "visit-closed" });

    expect(live.getState()).toEqual(INITIAL);
    expect(live.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
      { type: "cancel" },
      { type: "release" },
    ]);

    const settled = listening();

    settled.send({ type: "transcript", transcript: TRANSCRIPT });
    settled.send({ type: "visit-closed" });

    expect(settled.getState()).toEqual(INITIAL);
    expect(settled.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
      { type: "release" },
    ]);
  });
});

describe("the keyboard's visibility", () => {
  test("the keyboard reports one fact and the control and band derive from it", () => {
    const tester = dictation();

    tester.send({ type: "keyboard-changed", visible: true });

    expect(tester.getState()).toEqual({ ...INITIAL, keyboardVisible: true });
    expect(tester.getEffects()).toEqual([]);

    tester.send({ type: "keyboard-changed", visible: false });

    expect(tester.getState()).toEqual(INITIAL);
    expect(tester.getEffects()).toEqual([]);
  });
});

describe("the diagnostics strip", () => {
  test("a run lands in memory and the strip keeps only the last one", () => {
    const tester = dictation();

    tester.send({ type: "run", run: RUN });

    expect(tester.getState()).toEqual({ ...INITIAL, lastRun: RUN });

    tester.send({ type: "run", run: LATER_RUN });

    expect(tester.getState()).toEqual({ ...INITIAL, lastRun: LATER_RUN });
  });

  test("every run asks for exactly one log line, even when the strip replaces it", () => {
    const tester = dictation();

    tester.send({ type: "run", run: RUN });
    tester.send({ type: "run", run: LATER_RUN });

    expect(tester.getEffects()).toEqual([
      { type: "log-run", run: RUN },
      { type: "log-run", run: LATER_RUN },
    ]);
  });

  test("the strip opens and closes its details without losing the run", () => {
    const tester = dictation();

    tester.send({ type: "run", run: RUN });
    tester.send({ type: "diagnostics-toggled" });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      lastRun: RUN,
      diagnosticsExpanded: true,
    });

    tester.send({ type: "diagnostics-toggled" });

    expect(tester.getState()).toEqual({ ...INITIAL, lastRun: RUN });
  });

  test("a new run leaves the strip open when it was open", () => {
    const tester = dictation();

    tester.send({ type: "diagnostics-toggled" });
    tester.send({ type: "run", run: RUN });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      lastRun: RUN,
      diagnosticsExpanded: true,
    });
  });
});

describe("the diagnostics settings", () => {
  test("each switch flips its one setting", () => {
    const tester = dictation();

    tester.send({ type: "drafts-toggled" });
    tester.send({ type: "max-slice-toggled" });
    tester.send({ type: "audio-source-toggled" });
    tester.send({ type: "min-avg-logprob-toggled" });

    expect(tester.getState().settings).toEqual({
      drafts: false,
      maxSliceSeconds: 30,
      audioSource: 7,
      minAvgLogprob: -0.8,
    });

    tester.send({ type: "drafts-toggled" });
    tester.send({ type: "max-slice-toggled" });
    tester.send({ type: "audio-source-toggled" });
    tester.send({ type: "min-avg-logprob-toggled" });

    expect(tester.getState().settings).toEqual(DEFAULT_DICTATION_SETTINGS);
  });

  test("a recording starts with the settings the strip shows", () => {
    const tester = readyToSpeak();

    tester.send({ type: "drafts-toggled" });
    tester.send({ type: "max-slice-toggled" });
    tester.send({ type: "audio-source-toggled" });
    tester.send({ type: "min-avg-logprob-toggled" });
    tester.send({ type: "start-pressed" });

    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      {
        type: "start",
        settings: {
          drafts: false,
          maxSliceSeconds: 30,
          audioSource: 7,
          minAvgLogprob: -0.8,
        },
        path: null,
      },
    ]);
  });
});

describe("the f16 benchmark", () => {
  test("Pick f16 runs one benchmark and its rows land in the strip", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-pressed" });

    expect(tester.getState().benchmark).toEqual({ status: "running" });
    expect(tester.getEffects()).toEqual([{ type: "benchmark-f16" }]);

    tester.send({ type: "benchmark-finished", rows: BENCH_ROWS });

    expect(tester.getState().benchmark).toEqual({ status: "done", rows: BENCH_ROWS });
    expect(tester.getEffects()).toEqual([{ type: "benchmark-f16" }]);
  });

  test("cancelling the picker leaves the action ready to try again", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "benchmark-cancelled" });

    expect(tester.getState().benchmark).toEqual({ status: "idle" });
  });

  test("a failed benchmark names its message and a press starts over", () => {
    const tester = dictation();

    tester.send({ type: "benchmark-pressed" });
    tester.send({ type: "benchmark-failed", message: "The benchmark could not run." });

    expect(tester.getState().benchmark).toEqual({
      status: "failed",
      message: "The benchmark could not run.",
    });

    tester.send({ type: "benchmark-pressed" });

    expect(tester.getState().benchmark).toEqual({ status: "running" });
  });
});
