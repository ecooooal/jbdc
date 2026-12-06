import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { Linking } from "react-native";
import {
  formatDictationRun,
  SttError,
  type CorpusRecording,
  type Speech,
  type SpeechEngine,
} from "@/features/speech";
import { useReducerRunner } from "@/shared/hooks/use-reducer-runner";
import {
  createInitialDictationState,
  dictationReducer,
  type DictationEffect,
  type DictationEvent,
  type DictationState,
} from "./dictation-reducer";

/**
 * How often the reducer hears the time. The band's clock and the "Nothing
 * heard" caption are the only readers; the silence and limit rules are engine
 * facts and never run from here.
 */
const TICK_MS = 250;

const START_FAILED = "Speech recognition could not start.";
const BENCH_FAILED = "The benchmark could not run.";
const CORPUS_FAILED = "The corpus folder could not be written.";

type EngineEvent = Parameters<Parameters<SpeechEngine["subscribe"]>[0]>[0];

/** The engine's event channel as the reducer's facts; the clock rides the event. */
function engineFact(event: EngineEvent): DictationEvent {
  switch (event.type) {
    case "provisional":
      return { type: "provisional", sliceIndex: event.sliceIndex, text: event.text };
    case "slice-settled":
      return { type: "slice-settled", sliceIndex: event.sliceIndex, text: event.text };
    case "transcript":
      return { type: "transcript", transcript: event.transcript };
    case "run":
      return { type: "run", run: event.run };
    case "silence":
      return { type: "silence", now: Date.now() };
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
 * bridge between the pure band and the injected engine: the subscription turns
 * engine facts into reducer facts, and each declared effect makes one engine
 * call. A cancellation bumps a generation so a start that resolves after the ✕
 * never claims the microphone is listening.
 *
 * `enabled` is the build-time flag: without it the screen still owns the
 * reducer (hooks cannot be conditional) but never subscribes to the engine.
 */
export function useDictation(
  speech: Speech,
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

      case "start": {
        const run = generation.current + 1;

        generation.current = run;

        const begin = async () => {
          let recording: CorpusRecording | null = null;
          let failed = false;

          // The WAV is created before the microphone opens, so the engine
          // always has a path when its one start call runs.
          if (effect.folder !== null) {
            try {
              recording = await speech.corpus.createRecording(effect.folder);
            } catch {
              failed = true;
            }

            if (generation.current !== run) return;
            if (failed) dispatch({ type: "corpus-failed", message: CORPUS_FAILED });
            if (recording !== null) {
              dispatch({ type: "corpus-recording-created", recording });
            }
          }

          await speech.engine.start(effect.settings, recording?.path);
          if (generation.current !== run) return;

          dispatch({ type: "engine-started", now: Date.now() });
        };

        begin().catch(() => {
          if (generation.current !== run) return;

          dispatch({ type: "failed", error: { stage: "engine", message: START_FAILED } });
        });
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

      case "benchmark-f16":
        speech.engine.benchmarkF16().then(
          (rows) => {
            if (rows === null) {
              dispatch({ type: "benchmark-cancelled" });
              return;
            }

            dispatch({ type: "benchmark-finished", rows });
          },
          (error: unknown) => {
            dispatch({
              type: "benchmark-failed",
              message: error instanceof SttError ? error.message : BENCH_FAILED,
            });
          },
        );
        return;

      case "pick-corpus-folder":
        speech.corpus.pickFolder().then(
          (folder) => dispatch({ type: "corpus-folder-picked", folder }),
          () => dispatch({ type: "corpus-folder-picked", folder: null }),
        );
        return;

      case "corpus-record":
        speech.corpus.record(effect.recording, effect.text).catch(() => {
          dispatch({ type: "corpus-failed", message: CORPUS_FAILED });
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
  // unmounting it with the screen leaves no listener behind.
  useEffect(() => {
    if (!enabled) return;

    return speech.engine.subscribe((event) => dispatch(engineFact(event)));
  }, [dispatch, enabled, speech]);

  // The reducer has no clock. While the band shows a running time, or a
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
