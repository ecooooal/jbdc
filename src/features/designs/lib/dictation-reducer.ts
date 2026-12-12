import type { BenchmarkRun, ExtractionRun } from "@/features/pipeline";
import {
  DEFAULT_DICTATION_SETTINGS,
  RECORDING_LIMIT_MS,
  type CorpusFolder,
  type CorpusRecording,
  type DictationRun,
  type DictationSettings,
  type SttError,
  type Transcript,
} from "@/features/speech";

/**
 * The Edit screen's dictation slice: the sheet and the dock. The
 * visit reducer owns the Design's drafts; this reducer owns everything the
 * microphone does. Finals are its only text: a draft's words never reach the
 * reducer, only the fact that one is in flight. It never reads the clock — a
 * tick carries the time — and it asks for work as effects the bridge performs
 * against the injected speech engine. Nothing here writes to the database.
 */

/** How long the caption slot says "Nothing heard" after a settled Transcript with no text. */
export const NOTHING_HEARD_MS = 2_000;

/** What the strip says when a corpus start has no expected text to pair the WAV with. */
const CORPUS_TEXT_REQUIRED = "Type the expected text before recording.";

/** One slice of the sheet's text: a final. A draft never becomes one. */
export type DictationSlice = {
  sliceIndex: number;
  text: string;
};

export type DictationPhase =
  "idle" | "activating" | "listening" | "finalizing" | "settled" | "unavailable" | "error";

/**
 * Where the dictation sheet rests. The tap opens it full and Clear sends it
 * home; a drag, a first final, and a settlement can move it.
 */
export type DictationDetent = "hidden" | "peek" | "full";

/** What the Voice Feature's disk read answered on the last open or focus. */
export type DictationReadiness = "unknown" | "ready" | "missing";

/** What the microphone request answered on the last open or focus. */
export type DictationPermission = "unknown" | "granted" | "denied";

export type DictationState = {
  phase: DictationPhase;
  readiness: DictationReadiness;
  permission: DictationPermission;
  /** Whether the keyboard is up, as the controller reported it. */
  keyboardVisible: boolean;
  /** The detent the dictation sheet rests at; mid-gesture position is the host's. */
  sheet: DictationDetent;
  /** The whole finalized text so far, in slice order; a draft never enters it. */
  slices: DictationSlice[];
  /**
   * True only while the engine drafts the open slice; the reducer's one draft
   * fact, never its words.
   */
  drafting: boolean;
  /**
   * The accumulated kept text the sheet shows under its "Heard" line. Clear,
   * a pre-flight failure, and the visit's end wipe it; a new start appends
   * beneath it (GLOSSARY.md, Transcript).
   */
  keptText: string;
  /** The last recording's settled Transcript; its text folds into `keptText`. */
  transcript: Transcript | null;
  /** The diagnostics strip's last run this visit; memory only, one at a time. */
  lastRun: DictationRun | null;
  /** The last extraction's run record this visit; memory only, one at a time. */
  lastExtraction: ExtractionRun | null;
  /** Whether the diagnostics strip shows its details. */
  diagnosticsExpanded: boolean;
  /** The settings the next recording starts with; the strip's four switches. */
  settings: DictationSettings;
  /** The caption slot's transient line after a Transcript with no text. */
  notice: "nothing-heard" | null;
  /** When the transient notice goes; the tick that reaches it clears it. */
  noticeUntil: number | null;
  /** The last engine or model failure, shown in the caption slot. */
  error: { stage: SttError["stage"]; message: string } | null;
  /** When "Listening" began; elapsed time is a difference of ticks, not a clock read. */
  startedAt: number | null;
  elapsedMs: number;
  /** The run's identity: bumped on every accepted start so a late outcome can name its run. */
  runId: number;
  /** The A7 corpus's export folder; null keeps WAV recording off. */
  corpusFolder: CorpusFolder | null;
  /** Whether the SDK's directory picker is open. */
  corpusPicking: boolean;
  /** The WAV the live run is writing, or null when no corpus is on. */
  corpusRecording: CorpusRecording | null;
  /** The text the developer typed as the next WAV's expected text. */
  corpusExpectedText: string;
  /** The last corpus failure or refusal, shown in the strip; the next pick or text change clears it. */
  corpusError: string | null;
  /** Whether an LLM benchmark run is in flight; a second press while it runs asks for nothing. */
  benchmarkRunning: boolean;
  /** The benchmark run's identity: bumped on every accepted press so a stale outcome can name its run. */
  benchmarkRunId: number;
  /** The diagnostics strip's last benchmark this visit; memory only, one at a time. */
  lastBenchmark: BenchmarkRun | null;
  /** The last benchmark failure, shown in the strip; the next press clears it. */
  benchmarkError: string | null;
};

/**
 * What the outside world reported. Engine facts arrive through the bridge
 * subscription; readiness, permission, the keyboard's own surface facts, and
 * the visit's leave arrive from the screen.
 */
export type DictationEvent =
  | { type: "readiness-changed"; ready: boolean }
  | { type: "permission-changed"; granted: boolean }
  | { type: "keyboard-changed"; visible: boolean }
  | { type: "sheet-peeked" }
  | { type: "sheet-expanded" }
  | { type: "start-pressed" }
  | { type: "engine-started"; now: number }
  | { type: "final"; sliceIndex: number; text: string }
  | { type: "drafting" }
  | { type: "stop-pressed" }
  | { type: "transcript"; transcript: Transcript; now: number }
  | { type: "run"; run: DictationRun }
  | { type: "extraction-run"; run: ExtractionRun }
  | { type: "diagnostics-toggled" }
  | { type: "drafts-toggled" }
  | { type: "max-slice-toggled" }
  | { type: "audio-source-toggled" }
  | { type: "min-avg-logprob-toggled" }
  | { type: "corpus-pick-pressed" }
  | { type: "corpus-folder-picked"; folder: CorpusFolder | null }
  | { type: "expected-text-changed"; text: string }
  | { type: "corpus-recording-created"; recording: CorpusRecording; runId: number }
  | { type: "corpus-failed"; message: string; runId: number }
  | { type: "benchmark-pressed" }
  | { type: "benchmark-completed"; run: BenchmarkRun; runId: number }
  | { type: "benchmark-failed"; message: string; runId: number }
  | { type: "limit-reached" }
  | { type: "failed"; error: { stage: SttError["stage"]; message: string } }
  | { type: "backgrounded" }
  | { type: "visit-closed" }
  | { type: "clear-pressed" }
  | { type: "review-dismissed" }
  | { type: "tick"; now: number };

/**
 * What the bridge performs. The speech engine owns the microphone; navigation
 * and the system settings are the two unavailable captions' destinations.
 */
export type DictationEffect =
  | { type: "request-permission" }
  | { type: "prepare" }
  | { type: "create-corpus-recording"; folder: CorpusFolder; runId: number }
  | { type: "start"; settings: DictationSettings; path: string | null }
  | { type: "stop" }
  | { type: "cancel" }
  | { type: "release" }
  | { type: "log-run"; run: DictationRun }
  | { type: "pick-corpus-folder" }
  | { type: "warm-extractor" }
  | {
      type: "corpus-record";
      recording: CorpusRecording;
      text: string;
      transcript: Transcript;
      runId: number;
    }
  | { type: "corpus-discard"; recording: CorpusRecording }
  | { type: "run-benchmark"; runId: number }
  | { type: "open-voice-feature" }
  | { type: "open-settings" };

export type DictationResult = {
  state: DictationState;
  effects: DictationEffect[];
};

export function createInitialDictationState(): DictationState {
  return {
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
}

function only(state: DictationState): DictationResult {
  return { state, effects: [] };
}

function isLive(phase: DictationPhase): boolean {
  return phase === "activating" || phase === "listening" || phase === "finalizing";
}

/** A new run resets its own bookkeeping; the kept text is Clear's to wipe. */
function startingRun(state: DictationState): DictationState {
  return {
    ...state,
    notice: null,
    noticeUntil: null,
    startedAt: null,
    elapsedMs: 0,
    drafting: false,
    corpusRecording: null,
  };
}

/** The text the sheet shows is cleared whenever a recording is discarded. */
function withoutText(state: DictationState): DictationState {
  return { ...startingRun(state), slices: [], keptText: "", transcript: null };
}

/**
 * The accumulated kept text and the run's new text, joined the way
 * `buildTranscript` joins its finals: each side trimmed, blank sides dropped,
 * one space between them.
 */
function withKeptText(keptText: string, next: string): string {
  const kept = keptText.trim();
  const text = next.trim();

  if (kept === "") return text;
  if (text === "") return kept;

  return `${kept} ${text}`;
}

/**
 * The one settle Stop, the engine's cap, and a Continue run's early stop share:
 * the run finalizes and the sheet keeps the detent it rests at.
 */
function settling(state: DictationState): DictationState {
  return { ...state, phase: "finalizing", drafting: false };
}

/** The delete a discarded run owes its WAV, or no effect when none was written. */
function corpusDiscard(state: DictationState): DictationEffect[] {
  return state.corpusRecording === null
    ? []
    : [{ type: "corpus-discard", recording: state.corpusRecording }];
}

/**
 * The speech engine's caption slot reads the latest fact that has one: an
 * unavailable feature names its two destinations, a transient notice outranks
 * the resting caption, and the phase names the rest. Listening has no caption:
 * the run's own sheet speaks for it, and the dock is gone.
 */
export function dictationCaption(state: DictationState): string | null {
  if (state.phase === "unavailable") {
    return state.readiness === "missing" ? "Voice not ready" : "Microphone off";
  }

  if (state.notice === "nothing-heard") return "Nothing heard";

  switch (state.phase) {
    case "activating":
      return "Starting…";
    case "listening":
      return null;
    case "finalizing":
      return "Transcribing…";
    case "error":
      return state.error?.message ?? "Speech recognition stopped.";
    case "idle":
    case "settled":
      return "Edit with voice";
  }
}

/**
 * True while the microphone owns the surface: opening, listening, or the
 * finals settling. The form goes inert through all three; the sheet's body
 * stays scrollable so the Owner can suspend the tail follow, and at settled the
 * form is live again.
 */
export function dictationIsLive(state: DictationState): boolean {
  return isLive(state.phase);
}

/**
 * The run's sixty seconds minus what it has spent, for the sheet's waveform
 * meter. A selector over `startedAt` and the tick's `elapsedMs`, so the reducer
 * never reads a clock; the cap itself stays the engine's fact (`limit-reached`).
 */
export function dictationRemainingMs(state: DictationState): number {
  if (state.startedAt === null) return RECORDING_LIMIT_MS;

  return Math.max(0, RECORDING_LIMIT_MS - state.elapsedMs);
}

/** Whether the sheet has any text to show: a final, or text an earlier run kept. */
export function dictationHasText(state: DictationState): boolean {
  return state.slices.length > 0 || state.keptText !== "";
}

/**
 * The footer's composition, a selector over the phase: Stop alone while a run
 * is live, Continue with Clear at settled, and nothing while the finals settle.
 * The sheet renders one of the three.
 */
export type DictationFooter = "stop" | "continue-clear" | "none";

export function dictationFooter(state: DictationState): DictationFooter {
  if (state.phase === "finalizing") return "none";
  if (state.phase === "settled") return "continue-clear";

  if (state.phase === "activating" || state.phase === "listening") return "stop";

  return "none";
}

/** Replaces or inserts one finalized slice, keeping the sheet in recording order. */
function withSlice(
  slices: readonly DictationSlice[],
  sliceIndex: number,
  text: string,
): DictationSlice[] {
  const existing = slices.find((slice) => slice.sliceIndex === sliceIndex);

  const next = existing
    ? slices.map((slice) => (slice.sliceIndex === sliceIndex ? { ...slice, text } : slice))
    : [...slices, { sliceIndex, text }];

  return next.sort((left, right) => left.sliceIndex - right.sliceIndex);
}

export function dictationReducer(state: DictationState, event: DictationEvent): DictationResult {
  switch (event.type) {
    case "readiness-changed": {
      // A read that lands while the microphone is live, or after the text has
      // settled, must not rewrite the state on screen.
      if (isLive(state.phase) || state.phase === "settled") return only(state);

      const ready = event.ready;
      const asks =
        ready && state.readiness !== "ready"
          ? ([{ type: "request-permission" }, { type: "prepare" }] as const)
          : [];

      return {
        state: {
          ...(ready ? state : withoutText(state)),
          readiness: ready ? "ready" : "missing",
          phase: ready && state.permission !== "denied" ? "idle" : "unavailable",
          error: ready ? state.error : null,
          drafting: false,
        },
        effects: [...asks],
      };
    }
    case "permission-changed": {
      if (isLive(state.phase) || state.phase === "settled") return only(state);

      return only({
        ...(event.granted ? state : withoutText(state)),
        permission: event.granted ? "granted" : "denied",
        phase: event.granted && state.readiness !== "missing" ? "idle" : "unavailable",
        error: event.granted ? state.error : null,
        drafting: false,
      });
    }
    case "keyboard-changed":
      // The control and the settled sheet decide what the keys mean; the fact
      // itself changes nothing else.
      return only({ ...state, keyboardVisible: event.visible });
    case "sheet-peeked":
      // The chevron-down and a drag's end report the detent the sheet rests at;
      // the finger's position during the gesture belongs to the host, not here.
      return only({ ...state, sheet: "peek" });
    case "sheet-expanded":
      // A tap on the peek strip asks the sheet to open fully.
      return only({ ...state, sheet: "full" });
    case "start-pressed": {
      // The two unavailable captions are doors, not dead ends.
      if (state.phase === "unavailable") {
        return {
          state,
          effects: [
            state.readiness === "missing"
              ? { type: "open-voice-feature" }
              : { type: "open-settings" },
          ],
        };
      }

      // The microphone is only ever opened after both facts are true; the
      // request happens on open, so the first tap never prompts.
      if (state.readiness !== "ready" || state.permission !== "granted") return only(state);
      if (isLive(state.phase)) return only(state);

      // A picked folder makes every Dictation a corpus run, and a run with no
      // expected text has no manifest line to pair. Refuse before the WAV
      // exists, so nothing needs deleting.
      if (state.corpusFolder !== null && state.corpusExpectedText.trim() === "") {
        return only({ ...state, corpusError: CORPUS_TEXT_REQUIRED });
      }

      const runId = state.runId + 1;

      // A start that finds the sheet closed is the open the extractor's warm
      // rides: the load runs under the Dictation's own duration, so Stop goes
      // straight to the completion. A start that finds it open is the same
      // open, and the runtime's load is the idempotent seam.
      const warm: DictationEffect[] = state.sheet === "hidden" ? [{ type: "warm-extractor" }] : [];

      // A start at settled appends: the kept text stays and the new run's
      // pre-speech text arrives beneath it. Clear is the one wipe. The tap also
      // opens the sheet full at once, so the run's live indication is on screen
      // before the engine reports the microphone.
      return {
        state: {
          ...startingRun(state),
          phase: "activating",
          sheet: "full",
          error: null,
          runId,
        },
        effects:
          state.corpusFolder === null
            ? [...warm, { type: "start", settings: state.settings, path: null }]
            : [...warm, { type: "create-corpus-recording", folder: state.corpusFolder, runId }],
      };
    }
    case "engine-started":
      // Start resolves after the audio stream is live; the sheet reads
      // "Listening" from the tap, and the run's countdown starts from this fact.
      if (state.phase !== "activating") return only(state);

      return only({
        ...state,
        phase: "listening",
        startedAt: event.now,
        elapsedMs: 0,
        drafting: false,
      });
    case "drafting":
      // A provisional only exists while a slice is open; a repeat is the same
      // fact and must not allocate, so the sheet never re-renders per draft.
      if (state.phase !== "listening" || state.drafting) return only(state);

      return only({ ...state, drafting: true });
    case "final": {
      if (state.phase !== "listening" && state.phase !== "finalizing") return only(state);

      // The first final is the handoff: a live run's sheet is already full from
      // the tap and stays there, and a run stopped before its first final
      // raises a hidden sheet — the one a background left — already peeked. A
      // later final never moves the sheet.
      const first = state.slices.length === 0;
      const sheet =
        first && state.phase === "listening"
          ? "full"
          : first && state.sheet === "hidden"
            ? "peek"
            : state.sheet;

      return only({
        ...state,
        slices: withSlice(state.slices, event.sliceIndex, event.text),
        sheet,
        drafting: false,
      });
    }
    case "stop-pressed":
      // The footer's Stop is the one way to end a run, whether or not a final
      // exists: it lands the run where the sixty-second cap lands it —
      // finalizing, the transcript settling, and the sheet left at the detent
      // Stop found it at.
      if (state.phase === "listening") {
        return { state: settling(state), effects: [{ type: "stop" }] };
      }

      // A Continue run can be stopped while the microphone is still opening.
      // Nothing new was captured, so the kept text returns to settled intact at
      // the detent the sheet already rests at; a stop before any text exists
      // closes the sheet the tap opened and cancels the start.
      if (state.phase === "activating") {
        const cancels: DictationEffect[] = [{ type: "cancel" }, ...corpusDiscard(state)];

        if (dictationHasText(state)) {
          return {
            state: {
              ...startingRun(state),
              phase: "settled",
              slices: [],
              sheet: state.sheet,
              error: null,
            },
            effects: cancels,
          };
        }

        return {
          state: {
            ...withoutText(state),
            phase: "idle",
            sheet: "hidden",
            runId: state.runId + 1,
          },
          effects: cancels,
        };
      }

      return only(state);
    case "transcript": {
      // A late transcript from a recording Clear discarded finds an idle sheet
      // and is swallowed here.
      if (state.phase !== "listening" && state.phase !== "finalizing") return only(state);

      const recording = state.corpusRecording;
      const text = event.transcript.text.trim();
      const effects: DictationEffect[] =
        recording === null
          ? []
          : [
              text === ""
                ? { type: "corpus-discard", recording }
                : {
                    type: "corpus-record",
                    recording,
                    text: state.corpusExpectedText,
                    transcript: event.transcript,
                    runId: state.runId,
                  },
            ];

      // A settled Transcript with no text is the notice's one fact: the run
      // heard nothing. A first run has nothing to keep, so it returns the mic
      // and opens no sheet; a Continue run keeps its text and the sheet where
      // Stop leaves it.
      if (text === "") {
        const notice = {
          notice: "nothing-heard" as const,
          noticeUntil: event.now + NOTHING_HEARD_MS,
        };

        return {
          state: dictationHasText(state)
            ? {
                ...startingRun(state),
                phase: "settled",
                slices: [],
                corpusRecording: null,
                error: null,
                ...notice,
              }
            : {
                ...withoutText(state),
                phase: "idle",
                sheet: "hidden",
                error: null,
                ...notice,
              },
          effects,
        };
      }

      const keptText = withKeptText(state.keptText, event.transcript.text);

      return {
        state: {
          ...state,
          phase: "settled",
          slices: [],
          keptText,
          // The tap normally opened the sheet before the transcript; a run
          // whose only text is the transcript's own — one backgrounded before a
          // final — still rests peeked, never hidden with inked text and no
          // card.
          sheet: keptText === "" || state.sheet !== "hidden" ? state.sheet : "peek",
          transcript: event.transcript,
          notice: null,
          noticeUntil: null,
          error: null,
          drafting: false,
          corpusRecording: null,
        },
        effects,
      };
    }
    case "run":
      // Every run lands, including a discarded one: the strip shows the last
      // and one structured log line keeps the A5 table in logcat.
      return {
        state: { ...state, lastRun: event.run },
        effects: [{ type: "log-run", run: event.run }],
      };
    case "extraction-run":
      // The diagnostics strip reports the extraction that just ran; memory
      // only, and a dismissed run's late answer never reaches the reducer.
      return only({ ...state, lastExtraction: event.run });
    case "diagnostics-toggled":
      return only({ ...state, diagnosticsExpanded: !state.diagnosticsExpanded });
    case "drafts-toggled":
      return only({ ...state, settings: { ...state.settings, drafts: !state.settings.drafts } });
    case "max-slice-toggled":
      return only({
        ...state,
        settings: {
          ...state.settings,
          maxSliceSeconds: state.settings.maxSliceSeconds === 15 ? 30 : 15,
        },
      });
    case "audio-source-toggled":
      return only({
        ...state,
        settings: {
          ...state.settings,
          audioSource: state.settings.audioSource === 6 ? 7 : 6,
        },
      });
    case "min-avg-logprob-toggled":
      return only({
        ...state,
        settings: {
          ...state.settings,
          minAvgLogprob: state.settings.minAvgLogprob === null ? -0.8 : null,
        },
      });
    case "corpus-pick-pressed":
      // The picker pauses the app, so it never opens over a live microphone.
      if (isLive(state.phase) || state.corpusPicking) return only(state);

      return {
        state: { ...state, corpusPicking: true, corpusError: null },
        effects: [{ type: "pick-corpus-folder" }],
      };
    case "corpus-folder-picked":
      // A cancelled pick is not "turn WAV mode off"; the folder already set
      // stays until the picker answers with another one.
      return only({
        ...state,
        corpusPicking: false,
        corpusFolder: event.folder ?? state.corpusFolder,
        corpusError: null,
      });
    case "expected-text-changed":
      // Typing the expectation clears the refusal the last start left.
      return only({ ...state, corpusExpectedText: event.text, corpusError: null });
    case "corpus-recording-created":
      // Only the run the surface is waiting on adopts its WAV: one allocated
      // for a run a leave or the background ended, or for a run a new start
      // replaced, is deleted.
      if (event.runId !== state.runId || state.phase !== "activating") {
        return { state, effects: [{ type: "corpus-discard", recording: event.recording }] };
      }

      return {
        state: { ...state, corpusRecording: event.recording },
        effects: [{ type: "start", settings: state.settings, path: event.recording.path }],
      };
    case "corpus-failed": {
      // A failure while the current run's WAV is being created falls back to a
      // start with no path; one for a run the surface moved on from only shows
      // its message and never starts the run on screen.
      const failed = { ...state, corpusError: event.message };

      if (event.runId !== state.runId || state.phase !== "activating") return only(failed);

      return {
        state: failed,
        effects: [{ type: "start", settings: state.settings, path: null }],
      };
    }
    case "benchmark-pressed": {
      // One run at a time: a press while a run is in flight asks for nothing,
      // and a press clears the failure the last run left in the strip.
      if (state.benchmarkRunning) return only(state);

      const benchmarkRunId = state.benchmarkRunId + 1;

      return {
        state: { ...state, benchmarkRunning: true, benchmarkRunId, benchmarkError: null },
        effects: [{ type: "run-benchmark", runId: benchmarkRunId }],
      };
    }
    case "benchmark-completed": {
      // Only the run in flight lands: an outcome whose id is not the current
      // run's — one orphaned by the visit closing, say — arrives nowhere, so
      // it can neither land nor clear a later run's flag.
      if (!state.benchmarkRunning || event.runId !== state.benchmarkRunId) return only(state);

      return only({ ...state, benchmarkRunning: false, lastBenchmark: event.run });
    }
    case "benchmark-failed": {
      if (!state.benchmarkRunning || event.runId !== state.benchmarkRunId) return only(state);

      return only({ ...state, benchmarkRunning: false, benchmarkError: event.message });
    }
    case "limit-reached":
      // The engine's own sixty-second fact: it stops and settles itself, so
      // the reducer only moves the control to "Transcribing…" — exactly where
      // a Stop lands the run it stopped.
      if (state.phase !== "listening") return only(state);

      return only(settling(state));
    case "failed": {
      if (state.phase === "settled" || state.phase === "unavailable") return only(state);

      // A denied microphone is the unavailable caption, not an error colour.
      if (event.error.stage === "permission") {
        return {
          state: {
            ...withoutText(state),
            phase: "unavailable",
            permission: "denied",
            sheet: "hidden",
            error: null,
          },
          effects: isLive(state.phase) ? [{ type: "cancel" }, ...corpusDiscard(state)] : [],
        };
      }

      // A mid-run failure keeps the kept text and drops only the failed run's
      // own finals; a pre-flight failure has nothing to keep. A failure that
      // leaves no text closes the sheet the tap opened.
      const effects: DictationEffect[] = isLive(state.phase)
        ? [{ type: "cancel" }, ...corpusDiscard(state)]
        : [];

      if (state.phase === "listening" || state.phase === "finalizing") {
        return {
          state: {
            ...state,
            phase: "error",
            error: event.error,
            slices: [],
            sheet: state.keptText === "" ? "hidden" : state.sheet,
            drafting: false,
          },
          effects,
        };
      }

      return {
        state: {
          ...withoutText(state),
          phase: "error",
          sheet: "hidden",
          error: event.error,
        },
        effects,
      };
    }
    case "backgrounded":
      if (state.phase === "listening") {
        // Backgrounding is the one settle that peeks: the Owner is leaving the
        // screen, so a run with text stops and rests at its strip while the
        // transcript settles. A run with no text closes the sheet the tap
        // opened, and its first final raises it already peeked.
        return {
          state: {
            ...settling(state),
            sheet: dictationHasText(state) ? "peek" : "hidden",
          },
          effects: [{ type: "stop" }],
        };
      }

      if (state.phase === "activating") {
        // The start is cancelled, so the surface returns to idle and the run's
        // identity moves on: the sheet the tap opened closes, a corpus WAV the
        // ended run allocated is deleted instead of adopted, and the next press
        // is accepted.
        return {
          state: {
            ...withoutText(state),
            phase: "idle",
            sheet: "hidden",
            runId: state.runId + 1,
          },
          effects: [{ type: "cancel" }, ...corpusDiscard(state)],
        };
      }

      return only(state);
    case "visit-closed": {
      const live = isLive(state.phase);

      // The reset keeps the benchmark run counter: a run orphaned by the close
      // carries an id the next press must never reissue.
      return {
        state: { ...createInitialDictationState(), benchmarkRunId: state.benchmarkRunId },
        effects: [
          ...(live ? [{ type: "cancel" } as const] : []),
          { type: "release" },
          ...corpusDiscard(state),
        ],
      };
    }
    case "clear-pressed":
    case "review-dismissed":
      // Clear is the sheet's one closing door and it is offered only at settled:
      // a live run is stopped first, then cleared. It never stops a live run, so
      // it costs no final inference. A review dismissal is its own fact for
      // the same discard: the settled run's kept text goes, as Clear's does.
      if (state.phase !== "settled") return only(state);

      return only({ ...withoutText(state), phase: "idle", error: null, sheet: "hidden" });
    case "tick": {
      const noticeExpired =
        state.notice === "nothing-heard" &&
        state.noticeUntil !== null &&
        event.now >= state.noticeUntil;
      const elapsedMs =
        (state.phase === "listening" || state.phase === "finalizing") && state.startedAt !== null
          ? Math.max(0, event.now - state.startedAt)
          : state.elapsedMs;

      return only({
        ...state,
        notice: noticeExpired ? null : state.notice,
        noticeUntil: noticeExpired ? null : state.noticeUntil,
        elapsedMs,
      });
    }
  }
}
