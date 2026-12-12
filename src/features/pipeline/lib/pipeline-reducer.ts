import {
  normalizeCandidates,
  runDeterministicPass,
  type Candidates,
  type ExtractError,
  type ExtractionRun,
  type FieldDef,
} from "@/features/extraction";
import {
  DEFAULT_DICTATION_SETTINGS,
  type DictationSettings,
  type Transcript,
} from "@/features/speech";
import { mergeCandidates } from "./merge";
import { validateCandidates, type RejectedCandidate } from "./validator";

/**
 * The pipeline state machine: the decisions of one dictation-to-candidates
 * run. Speech and extraction are effects the driver performs; the rules
 * pass, the merge, the one normalization after the merge, and the
 * PatchValidator are pure and run here. The generation counter is the
 * run id: every accepted start bumps it and every outcome names the run
 * it belongs to, so a result from a dismissed run arrives nowhere.
 */

export type PipelinePhase =
  | "idle"
  | "starting"
  | "transcribing"
  | "sorting"
  | "ready"
  | "degraded"
  | "nothing-to-add"
  | "speech-error";

export type PipelineState = {
  phase: PipelinePhase;
  /** The run's identity: bumped on every accepted start and on a dismiss. */
  runId: number;
  /** The settled Transcript this run read, once speech has settled. */
  transcript: Transcript | null;
  /** The rules pass's candidates: landed first, while the model still reads. */
  ruleCandidates: Candidates;
  /** The accepted candidates, once a run has settled. */
  candidates: Candidates;
  /** The rejected candidates, each keeping its raw text beside its reason. */
  rejected: RejectedCandidate[];
  /** The LLM-owned field keys to enter by hand, named on the degraded exit. */
  manualFields: string[];
  /** The extractor's failure, on the degraded exit. */
  llmError: ExtractError | null;
  /** The last extraction's run record, success or failure; the diagnostics strip reads it. */
  extraction: ExtractionRun | null;
  /** The speech failure, on the speech-error exit: one sentence a surface can show. */
  error: { stage: string; message: string } | null;
};

/** What the outside world reported: gestures, engine facts, and extraction outcomes. */
export type PipelineEvent =
  | { type: "start-pressed" }
  | { type: "engine-started"; runId: number }
  | { type: "stop-pressed" }
  | { type: "transcript-received"; transcript: Transcript; runId: number }
  | { type: "transcript-submitted"; transcript: Transcript }
  | { type: "speech-failed"; error: { stage: string; message: string }; runId: number }
  | { type: "llm-succeeded"; run: ExtractionRun; runId: number }
  | { type: "llm-failed"; run: ExtractionRun & { error: ExtractError }; runId: number }
  | { type: "run-dismissed" };

/** What the driver performs against the injected speech engine and extractor. */
export type PipelineEffect =
  | { type: "start-speech"; settings: DictationSettings; runId: number }
  | { type: "stop-speech"; runId: number }
  | { type: "cancel-speech"; runId: number }
  | { type: "extract-llm"; transcript: string; runId: number };

export type PipelineResult = {
  state: PipelineState;
  effects: PipelineEffect[];
};

export function createInitialPipelineState(): PipelineState {
  return {
    phase: "idle",
    runId: 0,
    transcript: null,
    ruleCandidates: {},
    candidates: {},
    rejected: [],
    manualFields: [],
    llmError: null,
    extraction: null,
    error: null,
  };
}

function answer(state: PipelineState, ...effects: PipelineEffect[]): PipelineResult {
  return { state, effects };
}

/**
 * The pipeline reducer over one field list. On a settled Transcript the
 * deterministic rules pass runs at once — its rows land while the model
 * still reads — and the extractor is asked for the rest. When the model
 * answers, the two candidate sets merge by plain union, normalize once,
 * and validate; when it fails, the rule-owned rows stand alone and the
 * model-owned fields are named for entry by hand. A settled run with
 * nothing accepted and nothing rejected has nothing to add.
 */
export function createPipelineReducer(fields: readonly FieldDef[]) {
  const manualFields = fields
    .filter((field) => field.authority === "llm")
    .map((field) => field.key);

  /** Normalizes one merged set once, then validates it — the one order the pipeline judges in. */
  function judged(state: PipelineState, merged: Candidates, run: ExtractionRun): PipelineResult {
    const validation = validateCandidates(normalizeCandidates(merged, fields), fields, merged);
    const settled = Object.keys(validation.accepted).length > 0 || validation.rejected.length > 0;

    return answer({
      ...state,
      phase: settled ? "ready" : "nothing-to-add",
      candidates: validation.accepted,
      rejected: validation.rejected,
      manualFields: [],
      llmError: null,
      extraction: run,
    });
  }

  return function pipelineReducer(state: PipelineState, event: PipelineEvent): PipelineResult {
    switch (event.type) {
      case "start-pressed": {
        if (
          state.phase === "starting" ||
          state.phase === "transcribing" ||
          state.phase === "sorting"
        ) {
          return answer(state);
        }

        const runId = state.runId + 1;

        return answer(
          {
            ...createInitialPipelineState(),
            phase: "starting",
            runId,
          },
          { type: "start-speech", settings: DEFAULT_DICTATION_SETTINGS, runId },
        );
      }

      case "engine-started":
        if (state.phase !== "starting" || event.runId !== state.runId) return answer(state);

        return answer({ ...state, phase: "transcribing" });

      case "stop-pressed":
        if (state.phase !== "transcribing") return answer(state);

        return answer(state, { type: "stop-speech", runId: state.runId });

      case "transcript-received": {
        if (event.runId !== state.runId) return answer(state);
        if (state.phase !== "starting" && state.phase !== "transcribing") return answer(state);

        return answer(
          {
            ...state,
            phase: "sorting",
            transcript: event.transcript,
            ruleCandidates: runDeterministicPass(event.transcript.text, fields),
          },
          { type: "extract-llm", transcript: event.transcript.text, runId: event.runId },
        );
      }

      case "transcript-submitted": {
        // The Edit surface's dictation slice already recorded the run and
        // settled its Transcript; the submission is a new run that supersedes
        // any run in flight, so the rules pass runs at once and only the
        // extraction is asked for — the engine is never touched.
        const runId = state.runId + 1;

        return answer(
          {
            ...createInitialPipelineState(),
            phase: "sorting",
            runId,
            transcript: event.transcript,
            ruleCandidates: runDeterministicPass(event.transcript.text, fields),
          },
          { type: "extract-llm", transcript: event.transcript.text, runId },
        );
      }

      case "speech-failed":
        if (event.runId !== state.runId) return answer(state);
        if (
          state.phase !== "starting" &&
          state.phase !== "transcribing" &&
          state.phase !== "sorting"
        ) {
          return answer(state);
        }

        return answer({ ...state, phase: "speech-error", error: event.error });

      case "llm-succeeded":
        if (state.phase !== "sorting" || event.runId !== state.runId) return answer(state);

        return judged(
          state,
          mergeCandidates(state.ruleCandidates, event.run.candidates),
          event.run,
        );

      case "llm-failed": {
        if (state.phase !== "sorting" || event.runId !== state.runId) return answer(state);

        const validation = validateCandidates(
          normalizeCandidates(state.ruleCandidates, fields),
          fields,
          state.ruleCandidates,
        );

        return answer({
          ...state,
          phase: "degraded",
          candidates: validation.accepted,
          rejected: validation.rejected,
          manualFields,
          llmError: event.run.error,
          extraction: event.run,
        });
      }

      case "run-dismissed": {
        const effects: PipelineEffect[] =
          state.phase === "starting" || state.phase === "transcribing"
            ? [{ type: "cancel-speech", runId: state.runId }]
            : [];

        return answer({ ...createInitialPipelineState(), runId: state.runId + 1 }, ...effects);
      }
    }
  };
}
