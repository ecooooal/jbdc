import {
  DEFAULT_DICTATION_SETTINGS,
  type BenchmarkRow,
  type CorpusFolder,
  type CorpusRecording,
  type DictationRun,
  type DictationSettings,
  type SttError,
  type Transcript,
} from "@/features/speech";

/**
 * The Edit screen's dictation slice: the band and the floating control. The
 * visit reducer owns the Design's drafts; this reducer owns everything the
 * microphone does. It never reads the clock — a tick carries the time — and it
 * asks for work as effects the bridge performs against the injected speech
 * engine. Nothing here writes to the database.
 */

/** How long the caption slot says "Nothing heard" after a silent press. */
export const NOTHING_HEARD_MS = 2_000;

/** One slice of the band's text: a settled final, or the draft still open. */
export type DictationSlice = {
  sliceIndex: number;
  text: string;
  final: boolean;
};

export type DictationPhase =
  "idle" | "activating" | "listening" | "finalizing" | "settled" | "unavailable" | "error";

/** What the Voice Feature's disk read answered on the last open or focus. */
export type DictationReadiness = "unknown" | "ready" | "missing";

/** What the microphone request answered on the last open or focus. */
export type DictationPermission = "unknown" | "granted" | "denied";

/** The A2 benchmark's one action: idle, running, its rows, or its failure. */
export type DictationBenchmark =
  | { status: "idle" }
  | { status: "running" }
  | { status: "done"; rows: readonly BenchmarkRow[] }
  | { status: "failed"; message: string };

export type DictationState = {
  phase: DictationPhase;
  readiness: DictationReadiness;
  permission: DictationPermission;
  /** Whether the keyboard is up, as the controller reported it. */
  keyboardVisible: boolean;
  /** The whole text so far, in slice order: finals in ink, the open draft muted. */
  slices: DictationSlice[];
  /** The one Transcript this visit settled; memory only. */
  transcript: Transcript | null;
  /** The diagnostics strip's last run this visit; memory only, one at a time. */
  lastRun: DictationRun | null;
  /** Whether the diagnostics strip shows its details. */
  diagnosticsExpanded: boolean;
  /** The settings the next recording starts with; the strip's four switches. */
  settings: DictationSettings;
  /** The strip's f16 benchmark. */
  benchmark: DictationBenchmark;
  /** The caption slot's transient line after a silent press. */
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
  /** The last corpus failure, shown in the strip; the next pick clears it. */
  corpusError: string | null;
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
  | { type: "start-pressed" }
  | { type: "engine-started"; now: number }
  | { type: "provisional"; sliceIndex: number; text: string }
  | { type: "slice-settled"; sliceIndex: number; text: string }
  | { type: "stop-pressed" }
  | { type: "transcript"; transcript: Transcript }
  | { type: "run"; run: DictationRun }
  | { type: "diagnostics-toggled" }
  | { type: "drafts-toggled" }
  | { type: "max-slice-toggled" }
  | { type: "audio-source-toggled" }
  | { type: "min-avg-logprob-toggled" }
  | { type: "benchmark-pressed" }
  | { type: "benchmark-finished"; rows: readonly BenchmarkRow[] }
  | { type: "benchmark-cancelled" }
  | { type: "benchmark-failed"; message: string }
  | { type: "corpus-pick-pressed" }
  | { type: "corpus-folder-picked"; folder: CorpusFolder | null }
  | { type: "expected-text-changed"; text: string }
  | { type: "corpus-recording-created"; recording: CorpusRecording; runId: number }
  | { type: "corpus-failed"; message: string; runId: number }
  | { type: "silence"; now: number }
  | { type: "limit-reached" }
  | { type: "failed"; error: { stage: SttError["stage"]; message: string } }
  | { type: "backgrounded" }
  | { type: "visit-closed" }
  | { type: "cleared" }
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
  | { type: "benchmark-f16" }
  | { type: "pick-corpus-folder" }
  | { type: "corpus-record"; recording: CorpusRecording; text: string; runId: number }
  | { type: "corpus-discard"; recording: CorpusRecording }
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
    slices: [],
    transcript: null,
    lastRun: null,
    diagnosticsExpanded: false,
    settings: DEFAULT_DICTATION_SETTINGS,
    benchmark: { status: "idle" },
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
  };
}

function only(state: DictationState): DictationResult {
  return { state, effects: [] };
}

function isLive(phase: DictationPhase): boolean {
  return phase === "activating" || phase === "listening" || phase === "finalizing";
}

/** The text the band shows is cleared whenever a recording is discarded. */
function withoutText(state: DictationState): DictationState {
  return {
    ...state,
    slices: [],
    transcript: null,
    notice: null,
    noticeUntil: null,
    startedAt: null,
    elapsedMs: 0,
    corpusRecording: null,
  };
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
 * the resting caption, and the phase names the rest.
 */
export function dictationCaption(state: DictationState): string {
  if (state.phase === "unavailable") {
    return state.readiness === "missing" ? "Voice not ready" : "Microphone off";
  }

  if (state.notice === "nothing-heard") return "Nothing heard";

  switch (state.phase) {
    case "activating":
      return "Starting…";
    case "listening":
      return "Tap to stop";
    case "finalizing":
      return "Transcribing…";
    case "error":
      return state.error?.message ?? "Speech recognition stopped.";
    case "idle":
    case "settled":
      return "Tap to speak";
  }
}

/** True while the microphone is open; the form and band body go inert. */
export function dictationIsListening(state: DictationState): boolean {
  return state.phase === "listening";
}

/**
 * The same control starts and stops: while the microphone is open it is the
 * stop control, so the way to stop never disappears (DESIGN.md, Dictation).
 */
export function dictationControlFact(state: DictationState): DictationEvent {
  return state.phase === "listening" ? { type: "stop-pressed" } : { type: "start-pressed" };
}

/** Replaces or inserts one slice, keeping the band in recording order. */
function withSlice(
  slices: readonly DictationSlice[],
  sliceIndex: number,
  text: string,
  final: boolean,
): DictationSlice[] {
  const existing = slices.find((slice) => slice.sliceIndex === sliceIndex);

  // A draft never overwrites a slice the engine has already closed.
  if (existing?.final && !final) return [...slices];

  const next = existing
    ? slices.map((slice) => (slice.sliceIndex === sliceIndex ? { ...slice, text, final } : slice))
    : [...slices, { sliceIndex, text, final }];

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
      });
    }
    case "keyboard-changed":
      // The control and the settled band decide what the keys mean; the fact
      // itself changes nothing else.
      return only({ ...state, keyboardVisible: event.visible });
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

      const runId = state.runId + 1;

      return {
        state: {
          ...withoutText(state),
          phase: "activating",
          error: null,
          runId,
        },
        effects:
          state.corpusFolder === null
            ? [{ type: "start", settings: state.settings, path: null }]
            : [{ type: "create-corpus-recording", folder: state.corpusFolder, runId }],
      };
    }
    case "engine-started":
      // Start resolves after the audio stream is live; the control says
      // "Listening" from this fact, never from the request's press.
      if (state.phase !== "activating") return only(state);

      return only({ ...state, phase: "listening", startedAt: event.now, elapsedMs: 0 });
    case "provisional":
      if (state.phase !== "listening") return only(state);

      return only({
        ...state,
        slices: withSlice(state.slices, event.sliceIndex, event.text, false),
      });
    case "slice-settled":
      if (state.phase !== "listening" && state.phase !== "finalizing") return only(state);

      return only({
        ...state,
        slices: withSlice(state.slices, event.sliceIndex, event.text, true),
      });
    case "stop-pressed":
      if (state.phase !== "listening") return only(state);

      return { state: { ...state, phase: "finalizing" }, effects: [{ type: "stop" }] };
    case "transcript": {
      // A late final from a recording the ✕ discarded finds an idle band and
      // is swallowed here.
      if (state.phase !== "listening" && state.phase !== "finalizing") return only(state);

      const recording = state.corpusRecording;
      const effects: DictationEffect[] =
        recording === null
          ? []
          : [
              event.transcript.text.trim() === ""
                ? { type: "corpus-discard", recording }
                : {
                    type: "corpus-record",
                    recording,
                    text: state.corpusExpectedText,
                    runId: state.runId,
                  },
            ];

      return {
        state: {
          ...state,
          phase: "settled",
          slices: [],
          transcript: event.transcript,
          notice: null,
          noticeUntil: null,
          error: null,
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
    case "benchmark-pressed":
      if (state.benchmark.status === "running") return only(state);

      return {
        state: { ...state, benchmark: { status: "running" } },
        effects: [{ type: "benchmark-f16" }],
      };
    case "benchmark-finished":
      if (state.benchmark.status !== "running") return only(state);

      return only({ ...state, benchmark: { status: "done", rows: event.rows } });
    case "benchmark-cancelled":
      if (state.benchmark.status !== "running") return only(state);

      return only({ ...state, benchmark: { status: "idle" } });
    case "benchmark-failed":
      if (state.benchmark.status !== "running") return only(state);

      return only({ ...state, benchmark: { status: "failed", message: event.message } });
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
      return only({ ...state, corpusExpectedText: event.text });
    case "corpus-recording-created":
      // Only the run the surface is waiting on adopts its WAV: one allocated
      // for a run the ✕ or a leave ended, or for a run a new start replaced,
      // is deleted.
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
    case "silence":
      // A silent press stops with nothing to keep; the caption says so for two
      // seconds, then the tick that reaches the deadline clears it.
      if (!isLive(state.phase)) return only(state);

      return {
        state: {
          ...withoutText(state),
          phase: "idle",
          error: null,
          notice: "nothing-heard",
          noticeUntil: event.now + NOTHING_HEARD_MS,
        },
        effects: corpusDiscard(state),
      };
    case "limit-reached":
      // The engine's own sixty-second fact: it stops and settles itself, so
      // the reducer only moves the control to "Transcribing…".
      if (state.phase !== "listening") return only(state);

      return only({ ...state, phase: "finalizing" });
    case "failed": {
      if (state.phase === "settled" || state.phase === "unavailable") return only(state);

      // A denied microphone is the unavailable caption, not an error colour.
      if (event.error.stage === "permission") {
        return {
          state: {
            ...withoutText(state),
            phase: "unavailable",
            permission: "denied",
            error: null,
          },
          effects: isLive(state.phase) ? [{ type: "cancel" }, ...corpusDiscard(state)] : [],
        };
      }

      return {
        state: {
          ...withoutText(state),
          phase: "error",
          error: event.error,
        },
        effects: isLive(state.phase) ? [{ type: "cancel" }, ...corpusDiscard(state)] : [],
      };
    }
    case "backgrounded":
      if (state.phase === "listening") {
        return { state: { ...state, phase: "finalizing" }, effects: [{ type: "stop" }] };
      }

      if (state.phase === "activating") {
        // The start is cancelled, so the band returns to idle and the run's
        // identity moves on: a corpus WAV the ended run allocated is deleted
        // instead of adopted, and the next press is accepted.
        return {
          state: { ...withoutText(state), phase: "idle", runId: state.runId + 1 },
          effects: [{ type: "cancel" }, ...corpusDiscard(state)],
        };
      }

      return only(state);
    case "visit-closed": {
      const live = isLive(state.phase);

      return {
        state: createInitialDictationState(),
        effects: [
          ...(live ? [{ type: "cancel" } as const] : []),
          { type: "release" },
          ...corpusDiscard(state),
        ],
      };
    }
    case "cleared": {
      if (isLive(state.phase)) {
        return {
          state: { ...withoutText(state), phase: "idle", error: null },
          effects: [{ type: "cancel" }, ...corpusDiscard(state)],
        };
      }

      // The ✕ on a settled band clears the text; the microphone is already
      // closed, so nothing is stopped.
      if (state.phase === "settled") {
        return only({ ...withoutText(state), phase: "idle", error: null });
      }

      return only(state);
    }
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
