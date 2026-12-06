import type { Transcript } from "@/features/speech";
import { createReducerTester } from "@/shared/testing/reducer-tester";
import {
  createInitialDictationState,
  dictationCaption,
  dictationReducer,
  type DictationState,
} from "../lib/dictation-reducer";

const TRANSCRIPT: Transcript = {
  text: "Bias cut in silk",
  segments: [{ text: "Bias cut in silk", t0: 0, t1: 1_200, sliceIndex: 0 }],
  language: "en",
  audioMs: 15_000,
  finalizeMs: 900,
};

const INITIAL: DictationState = {
  phase: "idle",
  readiness: "unknown",
  permission: "unknown",
  keyboardVisible: false,
  slices: [],
  transcript: null,
  notice: null,
  noticeUntil: null,
  error: null,
  startedAt: null,
  elapsedMs: 0,
};

function dictation() {
  return createReducerTester(dictationReducer, createInitialDictationState());
}

function readyToSpeak() {
  const tester = dictation();

  tester.send({ type: "readiness-changed", ready: true });
  tester.send({ type: "permission-changed", granted: true });

  return tester;
}

function listening() {
  const tester = readyToSpeak();

  tester.send({ type: "start-pressed" });
  tester.send({ type: "engine-started", now: 1_000 });

  return tester;
}

const LISTENING: DictationState = {
  ...INITIAL,
  phase: "listening",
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
    });
    expect(dictationCaption(tester.getState())).toBe("Starting…");
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start" },
    ]);

    tester.send({ type: "engine-started", now: 1_000 });

    expect(tester.getState()).toEqual(LISTENING);
    expect(dictationCaption(tester.getState())).toBe("Tap to stop");
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start" },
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
      { type: "start" },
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
      { type: "start" },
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
      { type: "start" },
    ]);

    tester.send({ type: "transcript", transcript: TRANSCRIPT });

    expect(tester.getState()).toMatchObject({ phase: "settled", transcript: TRANSCRIPT });
  });

  test("backgrounding stops and settles the text it heard", () => {
    const tester = listening();

    tester.send({ type: "provisional", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "backgrounded" });

    expect(tester.getState()).toMatchObject({ phase: "finalizing" });
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start" },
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
    });
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start" },
      { type: "cancel" },
    ]);

    tester.send({ type: "transcript", transcript: TRANSCRIPT });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      readiness: "ready",
      permission: "granted",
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
    });
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start" },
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
    });
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start" },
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
      { type: "start" },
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
      { type: "start" },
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
