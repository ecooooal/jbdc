/**
 * The Voice Feature screen's decisions: the shared readiness slice plus the one
 * delete question. The readiness reducer stays the one owner of download,
 * verification, and deletion; this surface owns the rule that a ready feature
 * asks before it deletes, that an unconfirmed press declares no work, and that
 * a failed read keeps the state it has.
 */

import type { SpeechModelFile } from "./model-manifest";
import {
  createInitialVoiceReadinessState,
  createVoiceReadinessReducer,
  type VoiceReadinessEffect,
  type VoiceReadinessEvent,
  type VoiceReadinessState,
} from "./voice-readiness-reducer";

export type VoiceFeatureState = {
  readiness: VoiceReadinessState;
  /** True while the delete question is open; a delete press declares nothing else. */
  confirmingDelete: boolean;
};

/** What the screen reports as having happened; readiness facts pass through. */
export type VoiceFeatureEvent =
  | VoiceReadinessEvent
  | { type: "read-failed" }
  | { type: "delete-requested" }
  | { type: "delete-dismissed" };

export type VoiceFeatureEffect = VoiceReadinessEffect;

export type VoiceFeatureResult = {
  state: VoiceFeatureState;
  effects: VoiceFeatureEffect[];
};

export function createInitialVoiceFeatureState(): VoiceFeatureState {
  return { readiness: createInitialVoiceReadinessState(), confirmingDelete: false };
}

function answer(state: VoiceFeatureState, ...effects: VoiceFeatureEffect[]): VoiceFeatureResult {
  return { state, effects };
}

/**
 * The screen's rules over the manifest it is given. Delete asks only from
 * ready, and asking again keeps the one question. Keep or any dismiss closes
 * it and writes nothing. A confirmed delete is the only press that declares
 * the delivery's delete, and it closes the question as it starts; every other
 * readiness fact passes through the shared reducer unchanged.
 */
export function createVoiceFeatureReducer(files: readonly SpeechModelFile[]) {
  const voiceReadinessReducer = createVoiceReadinessReducer(files);

  return function voiceFeatureReducer(
    state: VoiceFeatureState,
    event: VoiceFeatureEvent,
  ): VoiceFeatureResult {
    switch (event.type) {
      case "read-failed":
        // The disk could not be read; the readiness keeps whatever it already
        // holds and the screen asks the delivery for nothing.
        return answer(state);

      case "delete-requested":
        if (state.readiness.status !== "ready") return answer(state);

        return answer({ ...state, confirmingDelete: true });

      case "delete-dismissed":
        return answer({ ...state, confirmingDelete: false });

      case "delete-pressed": {
        if (!state.confirmingDelete) return answer(state);

        const readiness = voiceReadinessReducer(state.readiness, event);

        return answer(
          { readiness: readiness.state, confirmingDelete: false },
          ...readiness.effects,
        );
      }

      default: {
        const readiness = voiceReadinessReducer(state.readiness, event);

        return answer({ ...state, readiness: readiness.state }, ...readiness.effects);
      }
    }
  };
}
