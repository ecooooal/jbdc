import { useEffect, useMemo, useRef } from "react";
import {
  assembleFieldList,
  createPipelineDriver,
  type LlmExtractor,
  type PipelineState,
  type TaxonomyLiveNames,
} from "@/features/pipeline";
import type { SpeechEngine } from "@/features/speech";
import { useReducerRunner } from "@/shared/hooks/use-reducer-runner";
import type { DictationState } from "./dictation-reducer";
import { DESIGN_TEXT_FIELDS, type DesignDrafts } from "./fields";
import { normalizeOptionalText } from "./optional-text";
import type { DesignFields, DesignPatch } from "./records";
import {
  createInitialReviewSheetState,
  reviewSheetReducer,
  type ReviewSheetChoices,
  type ReviewSheetEvent,
  type ReviewSheetState,
} from "./review-sheet-reducer";

/**
 * Runs Edit's review-sheet reducer and bridges it to the pipeline. The
 * dictation slice owns the microphone; when its run settles, the settled
 * Transcript is handed to the pipeline driver, which the pipeline composes
 * over the injected extractor and the field list assembled from the live
 * taxonomy. Pipeline states become review facts — the rule-owned rows first,
 * the merged rows when the model answers, the extraction-failure exit naming
 * the fields to enter by hand, and the nothing-to-add exit — each carrying
 * the generation the sheet opened with, so a late result from a dismissed
 * sheet arrives nowhere. Apply's one effect is handed to the Edit visit,
 * which stamps it as its own fact: the sheet never writes the Design.
 * Dismissing while rows are still pending dismisses the pipeline run and
 * discards the dictation run's kept text beside it.
 */
export function useReviewSheet({
  enabled,
  engine,
  extractor,
  dictation,
  taxonomy,
  current,
  choices,
  onApply,
  onDiscard,
}: {
  /** The build-time dictation flag: without it the bridge never subscribes. */
  enabled: boolean;
  /** The speech engine the pipeline driver is composed over. */
  engine: SpeechEngine;
  /** The composed extractor, or null where no provider composed one. */
  extractor: LlmExtractor | null;
  /** The dictation slice's state: the settled Transcript is its fact. */
  dictation: DictationState;
  /** The live taxonomy names the field list is assembled from. */
  taxonomy: TaxonomyLiveNames;
  /** The fields as the form shows them when the sheet opens. */
  current: DesignFields;
  /** How choice candidates resolve to names and ids, for this open. */
  choices: ReviewSheetChoices;
  /** The visit's door for Apply's accepted subset. */
  onApply(patch: DesignPatch): void;
  /** Discards the dictation run beside a pending dismissal. */
  onDiscard(): void;
}): readonly [ReviewSheetState, (event: ReviewSheetEvent) => void] {
  const perform = (effect: { type: "apply-candidates"; patch: DesignPatch }) => {
    onApply(effect.patch);
  };

  const [state, dispatch] = useReducerRunner(
    reviewSheetReducer,
    createInitialReviewSheetState,
    perform,
  );

  const fields = useMemo(
    () => (!enabled || extractor === null ? null : assembleFieldList(taxonomy)),
    [enabled, extractor, taxonomy],
  );

  const driver = useMemo(
    () =>
      extractor === null || fields === null
        ? null
        : createPipelineDriver({ engine, extractor, fields }),
    [engine, extractor, fields],
  );

  useEffect(() => {
    return () => {
      driver?.dispose();
    };
  }, [driver]);

  const generationRef = useRef(0);
  const openGenerationRef = useRef(0);
  const submittedTranscriptRef = useRef<DictationState["transcript"]>(null);
  const submittedRunRef = useRef(0);
  const rowsSentForRunRef = useRef(0);
  const settledForRunRef = useRef(0);
  const previousPhaseRef = useRef(dictation.phase);
  const stateRef = useRef(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // The pipeline's states, as the review sheet's facts. A state naming any
  // run but the submitted one — a dismissed run's late answer included —
  // arrives nowhere, as does anything after the sheet's generation closed.
  useEffect(() => {
    if (driver === null) return;

    return driver.subscribe((pipeline: PipelineState) => {
      const generation = openGenerationRef.current;

      if (generation === 0) return;

      // The sorting state is notified from inside the submission itself,
      // before the submitting breath can record the run it just made; the
      // sorting run is the submitted one.
      if (pipeline.phase === "sorting" && pipeline.runId !== submittedRunRef.current) {
        submittedRunRef.current = pipeline.runId;
      }

      if (pipeline.runId !== submittedRunRef.current) return;

      switch (pipeline.phase) {
        case "sorting": {
          if (rowsSentForRunRef.current === pipeline.runId) return;
          rowsSentForRunRef.current = pipeline.runId;
          dispatch({
            type: "rows-arrived",
            generation,
            candidates: pipeline.ruleCandidates,
            complete: false,
          });
          return;
        }

        case "ready": {
          if (settledForRunRef.current === pipeline.runId) return;
          settledForRunRef.current = pipeline.runId;
          dispatch({
            type: "rows-arrived",
            generation,
            candidates: pipeline.candidates,
            rejected: pipeline.rejected,
            complete: true,
          });
          return;
        }

        case "degraded": {
          if (settledForRunRef.current === pipeline.runId) return;
          settledForRunRef.current = pipeline.runId;
          if (pipeline.rejected.length > 0) {
            dispatch({
              type: "rows-arrived",
              generation,
              candidates: {},
              rejected: pipeline.rejected,
              complete: true,
            });
          }
          dispatch({ type: "extraction-failed", generation, manualFields: pipeline.manualFields });
          return;
        }

        case "nothing-to-add": {
          if (settledForRunRef.current === pipeline.runId) return;
          settledForRunRef.current = pipeline.runId;
          dispatch({ type: "rows-arrived", generation, candidates: {}, complete: true });
          return;
        }

        case "speech-error": {
          if (pipeline.error === null) return;
          dispatch({ type: "speech-failed", generation, message: pipeline.error.message });
          return;
        }

        default:
          return;
      }
    });
  }, [dispatch, driver]);

  // The settled Transcript is the handoff: it opens the sheet beside its
  // proposals and goes to the pipeline in the same breath. A speech failure
  // opens the sheet on its one sentence instead. Both facts are heard from
  // the dictation slice's state, once per run.
  const phase = dictation.phase;
  const transcript = dictation.transcript;
  const speechError = dictation.error;

  useEffect(() => {
    const previousPhase = previousPhaseRef.current;
    previousPhaseRef.current = phase;

    if (!enabled || driver === null || stateRef.current.phase !== "closed") return;

    if (
      phase === "settled" &&
      transcript !== null &&
      transcript !== submittedTranscriptRef.current
    ) {
      submittedTranscriptRef.current = transcript;

      const generation = generationRef.current + 1;
      generationRef.current = generation;
      openGenerationRef.current = generation;

      dispatch({
        type: "sheet-opened",
        generation,
        transcript: transcript.text,
        current,
        choices,
      });
      driver.submitTranscript(transcript);
      submittedRunRef.current = driver.getState().runId;
      return;
    }

    if (phase === "error" && previousPhase !== "error" && speechError !== null) {
      const generation = generationRef.current + 1;
      generationRef.current = generation;
      openGenerationRef.current = generation;

      dispatch({ type: "sheet-opened", generation, transcript: "", current, choices });
      dispatch({ type: "speech-failed", generation, message: speechError.message });
    }
  }, [choices, current, dispatch, driver, enabled, phase, speechError, transcript]);

  function sendReview(event: ReviewSheetEvent): void {
    if (event.type === "dismiss-pressed") {
      const pending = stateRef.current.pending;

      openGenerationRef.current = 0;
      driver?.dismiss();
      dispatch(event);
      if (pending) onDiscard();
      return;
    }

    dispatch(event);
  }

  return [state, sendReview] as const;
}

/** The Design fields as the form's drafts show them: blank text reads empty. */
export function fieldsFromDrafts(drafts: DesignDrafts): DesignFields {
  const text = {} as Record<(typeof DESIGN_TEXT_FIELDS)[number], string | null>;

  for (const field of DESIGN_TEXT_FIELDS) {
    text[field] = field === "name" ? drafts[field] : normalizeOptionalText(drafts[field]);
  }

  return {
    ...text,
    name: text.name ?? "",
    categoryId: drafts.categoryId,
    collectionId: drafts.collectionId,
  };
}
