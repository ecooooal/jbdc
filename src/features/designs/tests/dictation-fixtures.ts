/**
 * Fixtures shared by the dictation reducer suites. The sheet's recording
 * scenarios and the A7 corpus scenarios drive the same reducer from the same
 * ready surface, so they share one initial state, one Transcript, and the two
 * helpers that reach a ready or listening surface.
 */
import { DEFAULT_DICTATION_SETTINGS, type Transcript } from "@/features/speech";
import { createReducerTester } from "@/shared/testing/reducer-tester";
import {
  createInitialDictationState,
  dictationReducer,
  type DictationState,
} from "../lib/dictation-reducer";

export const TRANSCRIPT: Transcript = {
  text: "Bias cut in silk",
  segments: [{ text: "Bias cut in silk", t0: 0, t1: 1_200, sliceIndex: 0 }],
  language: "en",
  audioMs: 15_000,
  finalizeMs: 900,
};

/** What a run that heard nothing settles as: the notice's one fact. */
export const EMPTY_TRANSCRIPT: Transcript = {
  text: "",
  segments: [],
  language: "en",
  audioMs: 4_000,
  finalizeMs: 300,
};

export const INITIAL: DictationState = {
  phase: "idle",
  readiness: "unknown",
  permission: "unknown",
  keyboardVisible: false,
  sheet: "hidden",
  slices: [],
  drafting: false,
  keptText: "",
  transcript: null,
  lastRun: null,
  lastExtraction: null,
  diagnosticsExpanded: false,
  settings: DEFAULT_DICTATION_SETTINGS,
  notice: null,
  noticeUntil: null,
  error: null,
  startedAt: null,
  elapsedMs: 0,
  runId: 0,
  corpusFolder: null,
  corpusPicking: false,
  corpusRecording: null,
  corpusExpectedText: "",
  corpusError: null,
  benchmarkRunning: false,
  benchmarkRunId: 0,
  lastBenchmark: null,
  benchmarkError: null,
};

export function dictation() {
  return createReducerTester(dictationReducer, createInitialDictationState());
}

export function readyToSpeak() {
  const tester = dictation();

  tester.send({ type: "readiness-changed", ready: true });
  tester.send({ type: "permission-changed", granted: true });

  return tester;
}
