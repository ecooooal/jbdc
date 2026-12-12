import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { Linking } from "react-native";
import {
  formatBenchmarkRun,
  type LlmExtractor,
  type VoiceFeatureBenchmark,
} from "@/features/pipeline";
import { formatDictationRun, type Speech, type SpeechEngine } from "@/features/speech";
import { useReducerRunner } from "@/shared/hooks/use-reducer-runner";
import {
  createInitialDictationState,
  dictationReducer,
  type DictationEffect,
  type DictationEvent,
  type DictationState,
} from "./dictation-reducer";

/**
 * How often the reducer hears the time. The sheet's clock and the "Nothing
 * heard" caption are the only readers; the cap is an engine fact and never
 * runs from here.
 */
const TICK_MS = 250;

const START_FAILED = "Speech recognition could not start.";
const CORPUS_FAILED = "The corpus folder could not be written.";
const BENCHMARK_FAILED = "The benchmark could not run.";
const BENCHMARK_UNAVAILABLE = "The benchmark is not available.";

type EngineEvent = Parameters<Parameters<SpeechEngine["subscribe"]>[0]>[0];

/**
 * The engine's event channel as the reducer's facts; the clock rides the event.
 * A provisional is the engine's draft: the reducer keeps only whether one is in
 * flight, never its text.
 */
function engineFact(event: EngineEvent): DictationEvent | null {
  switch (event.type) {
    case "provisional":
      return { type: "drafting" };
    case "slice-settled":
      return { type: "final", sliceIndex: event.sliceIndex, text: event.text };
    case "transcript":
      return { type: "transcript", transcript: event.transcript, now: Date.now() };
    case "run":
      return { type: "run", run: event.run };
    case "limit-reached":
      return { type: "limit-reached" };
    case "error":
      return {
        type: "failed",
        error: { stage: event.error.stage, message: event.error.message },
      };
  }
}

/**
 * Runs Edit's dictation reducer and the speech work it asks for. It is the one
 * bridge between the pure reducer and the injected engine: the subscription turns
 * engine facts into reducer facts, and each declared effect makes one call. A
 * cancellation bumps a generation so a start that resolves after a cancel never
 * claims the microphone is listening.
 *
 * `enabled` is the build-time flag: without it the screen still owns the
 * reducer (hooks cannot be conditional) but never subscribes to the engine.
 * `benchmark` is the pipeline's composed LLM benchmark, or null where no
 * provider composed one; a run asked for without it fails into the strip.
 * `extractor` is the pipeline's composed extractor, or null where no provider
 * composed one; a start from the closed sheet asks its warm.
 */
export function useDictation(
  speech: Speech,
  benchmark: VoiceFeatureBenchmark | null,
  extractor: LlmExtractor | null,
  enabled: boolean,
): readonly [DictationState, (event: DictationEvent) => void] {
  const generation = useRef(0);

  const perform = (effect: DictationEffect, dispatch: (event: DictationEvent) => void) => {
    switch (effect.type) {
      case "request-permission":
        speech.engine.requestPermission().then(
          () => dispatch({ type: "permission-changed", granted: true }),
          () => dispatch({ type: "permission-changed", granted: false }),
        );
        return;

      case "prepare":
        speech.engine.prepare().catch(() => {});
        return;

      case "create-corpus-recording":
        // The outcome always comes back, even after a cancel or a leave, so the
        // reducer can delete a WAV it no longer adopts; the run id names which
        // run asked, so a late outcome never starts the run now on screen.
        speech.corpus.createRecording(effect.folder).then(
          (recording) =>
            dispatch({ type: "corpus-recording-created", recording, runId: effect.runId }),
          () => dispatch({ type: "corpus-failed", message: CORPUS_FAILED, runId: effect.runId }),
        );
        return;

      case "start": {
        const run = generation.current + 1;

        generation.current = run;

        speech.engine.start(effect.settings, effect.path ?? undefined).then(
          () => {
            if (generation.current !== run) return;

            dispatch({ type: "engine-started", now: Date.now() });
          },
          () => {
            if (generation.current !== run) return;

            dispatch({ type: "failed", error: { stage: "engine", message: START_FAILED } });
          },
        );
        return;
      }

      case "stop":
        speech.engine.stop().catch(() => {});
        return;

      case "cancel":
        generation.current += 1;
        speech.engine.cancel().catch(() => {});
        return;

      case "release":
        generation.current += 1;
        speech.engine.release().catch(() => {});
        return;

      case "log-run":
        // The A5 table is assembled from logcat; the strip only keeps one run.
        console.log(formatDictationRun(effect.run));
        return;

      case "run-benchmark": {
        if (benchmark === null) {
          dispatch({
            type: "benchmark-failed",
            message: BENCHMARK_UNAVAILABLE,
            runId: effect.runId,
          });
          return;
        }

        // The G0 table is assembled from logcat, one structured line per run;
        // the strip keeps the last measurement in memory. The outcome always
        // comes back carrying the run's id, so the reducer can refuse one a
        // visit close orphaned.
        benchmark.run().then(
          (run) => {
            console.log(formatBenchmarkRun(run));
            dispatch({ type: "benchmark-completed", run, runId: effect.runId });
          },
          () =>
            dispatch({ type: "benchmark-failed", message: BENCHMARK_FAILED, runId: effect.runId }),
        );
        return;
      }

      case "warm-extractor":
        // The load runs under the Dictation's own duration; `warm` never
        // rejects, so nothing dispatches back from it.
        void extractor?.warm();
        return;

      case "pick-corpus-folder":
        speech.corpus.pickFolder().then(
          (folder) => dispatch({ type: "corpus-folder-picked", folder }),
          () => dispatch({ type: "corpus-folder-picked", folder: null }),
        );
        return;

      case "corpus-record":
        speech.corpus.record(effect.recording, effect.text, effect.transcript).catch(() => {
          dispatch({ type: "corpus-failed", message: CORPUS_FAILED, runId: effect.runId });
        });
        return;

      case "corpus-discard":
        speech.corpus.discard(effect.recording).catch(() => {});
        return;

      case "open-voice-feature":
        router.push("/voice-feature");
        return;

      case "open-settings":
        Linking.openSettings().catch(() => {});
        return;
    }
  };

  const [state, dispatch] = useReducerRunner(
    dictationReducer,
    createInitialDictationState,
    perform,
  );

  // One subscription for the visit: every engine fact reaches the reducer, and
  // unmounting it with the screen leaves no listener behind. A provisional
  // dispatches the drafting fact and never its text.
  useEffect(() => {
    if (!enabled) return;

    return speech.engine.subscribe((event) => {
      const fact = engineFact(event);

      if (fact !== null) dispatch(fact);
    });
  }, [dispatch, enabled, speech]);

  // The reducer has no clock. While the sheet shows a running time, or a
  // "Nothing heard" caption waits out its two seconds, the bridge sends ticks.
  const ticking =
    state.phase === "listening" || state.phase === "finalizing" || state.notice !== null;

  useEffect(() => {
    if (!enabled || !ticking) return;

    const handle = setInterval(() => dispatch({ type: "tick", now: Date.now() }), TICK_MS);

    return () => clearInterval(handle);
  }, [dispatch, enabled, ticking]);

  return [state, dispatch] as const;
}
