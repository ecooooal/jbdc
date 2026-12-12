import { useEffect, useMemo, useRef } from "react";
import {
  assembleFieldList,
  createPipelineDriver,
  type ExtractionRun,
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
  type ReviewSheetEffect,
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
 * sheet arrives nowhere. Apply's effect is handed to the Edit visit, which
 * stamps it as its own fact: the sheet never writes the Design. Dismissing
 * while rows are still pending dismisses the pipeline run and discards the
 * dictation run's kept text beside it, as `onDiscard`. The dictation sheet's
 * open warms the composed extractor's model once per open, so the Dictation's
 * own duration pays for the load.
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
  onExtraction,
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
  /** Hears the extraction that just ran, for the diagnostics strip. */
  onExtraction(run: ExtractionRun): void;
}): readonly [ReviewSheetState, (event: ReviewSheetEvent) => void] {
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

  const perform = (effect: ReviewSheetEffect) => {
    switch (effect.type) {
      case "apply-candidates":
        onApply(effect.patch);
        return;
      case "discarded":
        driver?.dismiss();
        onDiscard();
        return;
    }
  };

  const [state, dispatch] = useReducerRunner(
    reviewSheetReducer,
    createInitialReviewSheetState,
    perform,
  );

  useEffect(() => {
    return () => {
      driver?.dispose();
    };
  }, [driver]);

  // The extraction model is warmed from the dictation sheet's open, so the
  // Dictation's own duration absorbs its load and Stop goes straight to the
  // completion. One warm per open: a final, a detent move, and every other
  // state the run reports leave the open the sheet opened with alone; a
  // reopened sheet asks again, and the runtime's load is the idempotent seam.
  const sheetOpen = dictation.sheet !== "hidden";
  const warmedRef = useRef(false);

  useEffect(() => {
    if (driver === null || extractor === null) return;

    if (!sheetOpen) {
      warmedRef.current = false;
      return;
    }

    if (warmedRef.current) return;

    warmedRef.current = true;
    void extractor.warm();
  }, [driver, extractor, sheetOpen]);

  // The extraction record is a diagnostic, not a sheet fact: it is heard as
  // soon as a run lands, success or failure, and the last record wins. A
  // dismissed run's late answer is already inert in the driver, so nothing
  // arrives after a dismiss.
  const forwardedExtractionRef = useRef<ExtractionRun | null>(null);

  useEffect(() => {
    if (driver === null) return;

    return driver.subscribe((pipeline) => {
      const run = pipeline.extraction;

      if (run === null || run === forwardedExtractionRef.current) return;

      forwardedExtractionRef.current = run;
      onExtraction(run);
    });
  }, [driver, onExtraction]);

  const reviewPhase = state.phase;
  const reviewGeneration = state.generation;

  const submittedTranscriptRef = useRef<DictationState["transcript"]>(null);
  const submittedRunRef = useRef(0);
  const openedSpeechErrorRef = useRef<DictationState["error"]>(null);

  // The pipeline's states, as the review sheet's facts. A state naming any
  // run but the submitted one — a dismissed run's late answer included —
  // arrives nowhere, as does anything after the sheet's generation closed.
  // The driver hears each distinct state once; the bridge also hears the
  // state the driver has already settled into as it subscribes, so the
  // sorting state the submission landed while the sheet was still closed is
  // not lost when the open sheet's subscription replaces the closed one.
  useEffect(() => {
    if (driver === null) return;

    const hearPipeline = (pipeline: PipelineState) => {
      if (reviewPhase === "closed") return;

      const generation = reviewGeneration;

      if (pipeline.runId !== submittedRunRef.current) return;

      switch (pipeline.phase) {
        case "sorting": {
          dispatch({
            type: "rows-arrived",
            generation,
            candidates: pipeline.ruleCandidates,
            complete: false,
          });
          return;
        }

        case "ready": {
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
          // The degraded state's own candidates are the rule rows: heard
          // here, they stand whichever state the bridge caught first.
          dispatch({
            type: "rows-arrived",
            generation,
            candidates: pipeline.candidates,
            rejected: pipeline.rejected,
            complete: true,
          });
          dispatch({ type: "extraction-failed", generation, manualFields: pipeline.manualFields });
          return;
        }

        case "nothing-to-add": {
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
    };

    const unsubscribe = driver.subscribe(hearPipeline);

    hearPipeline(driver.getState());

    return unsubscribe;
  }, [dispatch, driver, reviewGeneration, reviewPhase]);

  // The settled Transcript is the handoff: it goes to the pipeline and opens
  // the sheet beside its proposals in the same breath, the submitted run
  // recorded from the submission's own answer. A speech failure opens the
  // sheet on its one sentence instead. Both facts are heard from the
  // dictation slice's state, once per run — the settled edge on the
  // Transcript submitted, the error edge on the error object opened on.
  const phase = dictation.phase;
  const transcript = dictation.transcript;
  const speechError = dictation.error;

  useEffect(() => {
    if (!enabled || driver === null || reviewPhase !== "closed") return;

    if (
      phase === "settled" &&
      transcript !== null &&
      transcript !== submittedTranscriptRef.current
    ) {
      submittedTranscriptRef.current = transcript;
      submittedRunRef.current = driver.submitTranscript(transcript);

      const generation = reviewGeneration + 1;

      dispatch({
        type: "sheet-opened",
        generation,
        transcript: transcript.text,
        current,
        choices,
      });
      return;
    }

    if (phase === "error" && speechError !== null && speechError !== openedSpeechErrorRef.current) {
      openedSpeechErrorRef.current = speechError;

      const generation = reviewGeneration + 1;

      dispatch({ type: "sheet-opened", generation, transcript: "", current, choices });
      dispatch({ type: "speech-failed", generation, message: speechError.message });
    }
  }, [
    choices,
    current,
    dispatch,
    driver,
    enabled,
    phase,
    reviewGeneration,
    reviewPhase,
    speechError,
    transcript,
  ]);

  function sendReview(event: ReviewSheetEvent): void {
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
