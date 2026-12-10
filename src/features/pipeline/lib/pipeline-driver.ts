import type { FieldDef, LlmExtractor } from "@/features/extraction";
import type { SpeechEngine } from "@/features/speech";
import {
  createInitialPipelineState,
  createPipelineReducer,
  type PipelineEffect,
  type PipelineEvent,
  type PipelineState,
} from "./pipeline-reducer";

/**
 * The pipeline driver: the thin bridge between the pure pipeline reducer
 * and the injected speech engine and extractor. It subscribes to the
 * engine — a settled Transcript and a speech failure are the only facts
 * the run reads — performs each declared effect with one call, and folds
 * every outcome back as an event carrying its run id, so a result from a
 * dismissed run is inert. It decides nothing itself.
 */

const START_FAILED = "Speech recognition could not start.";
const STOP_FAILED = "Speech recognition could not stop.";
const EXTRACT_FAILED = "The extraction could not finish.";

/** What the driver is composed from: the two stacks and the field list between them. */
export type PipelineDriverDeps = {
  engine: SpeechEngine;
  extractor: LlmExtractor;
  fields: readonly FieldDef[];
};

/** One driven run: read the state, press start and stop, dismiss, dispose. */
export type PipelineDriver = {
  getState(): PipelineState;
  start(): void;
  stop(): void;
  dismiss(): void;
  dispose(): void;
};

export function createPipelineDriver({
  engine,
  extractor,
  fields,
}: PipelineDriverDeps): PipelineDriver {
  const reducer = createPipelineReducer(fields);
  let state = createInitialPipelineState();
  let liveRunId: number | null = null;

  function perform(effect: PipelineEffect): void {
    switch (effect.type) {
      case "start-speech":
        liveRunId = effect.runId;
        engine.start(effect.settings).then(
          () => dispatch({ type: "engine-started", runId: effect.runId }),
          () =>
            dispatch({
              type: "speech-failed",
              error: { stage: "engine", message: START_FAILED },
              runId: effect.runId,
            }),
        );
        return;

      case "stop-speech":
        engine.stop().catch(() =>
          dispatch({
            type: "speech-failed",
            error: { stage: "engine", message: STOP_FAILED },
            runId: effect.runId,
          }),
        );
        return;

      case "cancel-speech":
        engine.cancel().catch(() => {});
        return;

      case "extract-llm":
        extractor.extract(effect.transcript, fields).then(
          (outcome) => {
            if ("error" in outcome) {
              dispatch({ type: "llm-failed", error: outcome.error, runId: effect.runId });
            } else {
              dispatch({
                type: "llm-succeeded",
                candidates: outcome.candidates,
                runId: effect.runId,
              });
            }
          },
          () =>
            dispatch({
              type: "llm-failed",
              error: { stage: "generate", message: EXTRACT_FAILED },
              runId: effect.runId,
            }),
        );
        return;
    }
  }

  function dispatch(event: PipelineEvent): void {
    if (event.type === "run-dismissed") liveRunId = null;

    const result = reducer(state, event);
    state = result.state;

    for (const effect of result.effects) perform(effect);
  }

  const unsubscribe = engine.subscribe((event) => {
    if (liveRunId === null) return;

    const runId = liveRunId;

    if (event.type === "transcript") {
      dispatch({ type: "transcript-received", transcript: event.transcript, runId });
    } else if (event.type === "error") {
      dispatch({
        type: "speech-failed",
        error: { stage: event.error.stage, message: event.error.message },
        runId,
      });
    }
  });

  return {
    getState: () => state,
    start: () => dispatch({ type: "start-pressed" }),
    stop: () => dispatch({ type: "stop-pressed" }),
    dismiss: () => dispatch({ type: "run-dismissed" }),
    dispose: unsubscribe,
  };
}
