import type { ExtractionRun } from "@/features/pipeline";
import { DEFAULT_DICTATION_SETTINGS, type DictationRun } from "@/features/speech";
import { dictationCaption, type DictationState } from "../lib/dictation-reducer";
import {
  EMPTY_TRANSCRIPT,
  INITIAL,
  TRANSCRIPT,
  dictation,
  readyToSpeak,
} from "./dictation-fixtures";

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

const EXTRACTION: ExtractionRun = {
  promptMs: 520,
  decodeTokensPerSecond: 19.7,
  rawAnswer: '{"silhouette":"Wide lapel"}',
  candidates: { silhouette: "Wide lapel" },
  rejected: [],
  error: null,
};

const LATER_EXTRACTION: ExtractionRun = {
  ...EXTRACTION,
  promptMs: 640,
  rawAnswer: '{"neckline":"low"}',
};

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
  sheet: "full",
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
      sheet: "full",
    });
    expect(dictationCaption(tester.getState())).toBe("Starting…");
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "warm-extractor" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);

    tester.send({ type: "engine-started", now: 1_000 });

    expect(tester.getState()).toEqual(LISTENING);
    expect(dictationCaption(tester.getState())).toBeNull();
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "warm-extractor" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);
  });

  test("stop finalizes and the settled Transcript replaces the live slices", () => {
    const tester = listening();

    tester.send({ type: "final", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "stop-pressed" });

    expect(tester.getState()).toMatchObject({ phase: "finalizing" });
    expect(dictationCaption(tester.getState())).toBe("Transcribing…");
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "warm-extractor" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
      { type: "stop" },
    ]);

    tester.send({ type: "final", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      phase: "settled",
      readiness: "ready",
      permission: "granted",
      keptText: TRANSCRIPT.text,
      transcript: TRANSCRIPT,
      sheet: "full",
      startedAt: 1_000,
      elapsedMs: 0,
      runId: 1,
    });
  });

  test("a new recording starts a fresh run without touching the kept Transcript", () => {
    const tester = listening();

    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    tester.send({ type: "start-pressed" });

    expect(tester.getState()).toMatchObject({
      phase: "activating",
      transcript: TRANSCRIPT,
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
      { type: "warm-extractor" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);

    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 61_000 });

    expect(tester.getState()).toMatchObject({ phase: "settled", transcript: TRANSCRIPT });
  });

  test("the cap alone ends a run that heard nothing, with the same notice as Stop", () => {
    const tester = listening();

    tester.send({ type: "limit-reached" });
    tester.send({ type: "transcript", transcript: EMPTY_TRANSCRIPT, now: 61_000 });

    expect(tester.getState()).toMatchObject({
      phase: "idle",
      transcript: null,
      slices: [],
      notice: "nothing-heard",
      noticeUntil: 63_000,
    });
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "warm-extractor" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);
  });

  test("backgrounding while the microphone opens returns the surface to idle", () => {
    const tester = readyToSpeak();

    tester.send({ type: "start-pressed" });
    tester.send({ type: "backgrounded" });

    expect(tester.getState()).toEqual({
      ...INITIAL,
      readiness: "ready",
      permission: "granted",
      runId: 2,
    });
    expect(dictationCaption(tester.getState())).toBe("Edit with voice");
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "warm-extractor" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
      { type: "cancel" },
    ]);
  });

  test("a start pressed after backgrounding while activating is accepted", () => {
    const tester = readyToSpeak();

    tester.send({ type: "start-pressed" });
    tester.send({ type: "backgrounded" });
    const before = tester.getEffects().length;
    tester.send({ type: "start-pressed" });

    expect(tester.getState()).toMatchObject({ phase: "activating", runId: 3 });
    expect(tester.getEffects().slice(before)).toEqual([
      { type: "warm-extractor" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);
  });

  test("backgrounding stops and settles the text it heard", () => {
    const tester = listening();

    tester.send({ type: "final", sliceIndex: 0, text: "Bias cut" });
    tester.send({ type: "backgrounded" });

    expect(tester.getState()).toMatchObject({ phase: "finalizing", sheet: "peek" });
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "warm-extractor" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
      { type: "stop" },
    ]);

    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });

    expect(tester.getState()).toMatchObject({ phase: "settled", transcript: TRANSCRIPT });
  });
});

describe("the drafting fact", () => {
  test("the first draft raises it while listening", () => {
    const tester = listening();

    tester.send({ type: "drafting" });

    expect(tester.getState()).toMatchObject({ phase: "listening", drafting: true });
  });

  test("a repeat while already raised returns the same state object", () => {
    const tester = listening();

    tester.send({ type: "drafting" });
    const drafted = tester.getState();

    tester.send({ type: "drafting" });

    expect(tester.getState()).toBe(drafted);
  });

  test("outside listening it changes nothing", () => {
    const tester = readyToSpeak();
    const before = tester.getState();

    tester.send({ type: "drafting" });

    expect(tester.getState()).toBe(before);
  });

  test("a final lowers it and the next draft raises it again", () => {
    const tester = listening();

    tester.send({ type: "drafting" });
    tester.send({ type: "final", sliceIndex: 0, text: "Bias cut" });

    expect(tester.getState()).toMatchObject({ phase: "listening", drafting: false });

    tester.send({ type: "drafting" });

    expect(tester.getState()).toMatchObject({ phase: "listening", drafting: true });
  });

  test("stop-pressed while listening lowers it and moves to finalizing", () => {
    const tester = listening();

    tester.send({ type: "drafting" });
    tester.send({ type: "stop-pressed" });

    expect(tester.getState()).toMatchObject({ phase: "finalizing", drafting: false });
  });
});

describe("dictation clearing", () => {
  test("a Stop with no text settles with Nothing heard for two seconds and opens no sheet", () => {
    const tester = listening();

    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: EMPTY_TRANSCRIPT, now: 10_000 });

    expect(tester.getState()).toMatchObject({
      phase: "idle",
      transcript: null,
      slices: [],
      sheet: "hidden",
      notice: "nothing-heard",
      noticeUntil: 12_000,
    });
    expect(dictationCaption(tester.getState())).toBe("Nothing heard");
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "warm-extractor" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
      { type: "stop" },
    ]);

    tester.send({ type: "tick", now: 11_999 });
    expect(tester.getState()).toMatchObject({ notice: "nothing-heard" });

    tester.send({ type: "tick", now: 12_000 });
    expect(tester.getState()).toMatchObject({ notice: null, noticeUntil: null });
    expect(dictationCaption(tester.getState())).toBe("Edit with voice");
  });

  test("leaving Edit stops, discards, and releases the services", () => {
    const live = listening();

    live.send({ type: "final", sliceIndex: 0, text: "Bias cut" });
    live.send({ type: "visit-closed" });

    expect(live.getState()).toEqual(INITIAL);
    expect(live.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "warm-extractor" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
      { type: "cancel" },
      { type: "release" },
    ]);

    const settled = listening();

    settled.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    settled.send({ type: "visit-closed" });

    expect(settled.getState()).toEqual(INITIAL);
    expect(settled.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "warm-extractor" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
      { type: "release" },
    ]);
  });
});

describe("the keyboard's visibility", () => {
  test("the keyboard reports one fact and the control and sheet derive from it", () => {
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

  test("an extraction lands as the strip's last record and asks for nothing", () => {
    const tester = dictation();

    tester.send({ type: "extraction-run", run: EXTRACTION });

    expect(tester.getState()).toEqual({ ...INITIAL, lastExtraction: EXTRACTION });
    expect(tester.getEffects()).toEqual([]);

    tester.send({ type: "extraction-run", run: LATER_EXTRACTION });

    expect(tester.getState()).toEqual({ ...INITIAL, lastExtraction: LATER_EXTRACTION });
    expect(tester.getEffects()).toEqual([]);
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
      minAvgLogprob: null,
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
      { type: "warm-extractor" },
      {
        type: "start",
        settings: {
          drafts: false,
          maxSliceSeconds: 30,
          audioSource: 7,
          minAvgLogprob: null,
        },
        path: null,
      },
    ]);
  });
});

describe("the extractor's warm", () => {
  test("a start from the closed sheet warms once, and a close lets it again", () => {
    const tester = readyToSpeak();
    tester.send({ type: "start-pressed" });
    expect(tester.getEffects().slice(2)).toEqual([
      { type: "warm-extractor" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);

    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    tester.send({ type: "clear-pressed" });
    const before = tester.getEffects().length;
    tester.send({ type: "start-pressed" });

    expect(tester.getEffects().slice(before)).toEqual([
      { type: "warm-extractor" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);
  });

  test("an open sheet's start and detent moves declare no warm", () => {
    const tester = listening();
    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    const before = tester.getEffects().length;
    tester.send({ type: "start-pressed" });
    tester.send({ type: "sheet-peeked" });
    tester.send({ type: "sheet-expanded" });

    expect(tester.getEffects().slice(before)).toEqual([
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);
  });
});
