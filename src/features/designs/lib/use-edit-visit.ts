import { router } from "expo-router";
import { useCallback } from "react";
import { useDatabase } from "@/features/database/react";
import { recordEdit } from "@/features/history";
import { useReducerRunner } from "@/shared/hooks/use-reducer-runner";
import {
  createInitialEditDesignState,
  editDesignReducer,
  stampedEvent,
  writeOutcome,
  type EditDesignEffect,
  type EditDesignEvent,
  type EditDesignGesture,
  type EditDesignState,
} from "./edit-design-reducer";
import { writeDesign, type Design } from "./records";

/**
 * The one write that moves a Design to Trash, as the Edit route injects it.
 * `designs` never imports `trash`: the route binds the trash module's write to
 * its database and hands it in, and the visit performs it like any other
 * effect. It answers the row it moved, or null when no live row is there.
 */
export type MoveToTrash = (designId: string, now: number) => Design | null;

/**
 * Runs Edit's reducer and the work it asks for. Every catalog call is
 * synchronous, so an effect is performed inside `send` and its outcomes are
 * sent straight back — no pending-effect list and no second render. The reducer
 * decides what changed and when; this bridge only hands those changes to the
 * one write path and dispatches the events `writeOutcome` makes of its answer.
 * The route-injected trash write and the dismissal to the Library are the
 * visit's other two effects.
 *
 * The visit owns the clock (`FRONTEND_STATE` 5): the screen sends gestures with
 * the time left out, and `send` is the one place that stamps it.
 */
export function useEditVisit(
  designId: string,
  moveToTrash: MoveToTrash,
): readonly [EditDesignState, (gesture: EditDesignGesture) => void] {
  const database = useDatabase();

  const perform = useCallback(
    (effect: EditDesignEffect, dispatch: (event: EditDesignEvent) => void) => {
      if (effect.type === "trash-design") {
        const trashed = moveToTrash(effect.designId, effect.now);

        dispatch(
          trashed
            ? { type: "design-trashed", designId: effect.designId }
            : { type: "trash-failed", designId: effect.designId },
        );
        return;
      }

      if (effect.type === "dismiss-to-library") {
        router.dismissTo("/");
        return;
      }

      if (effect.type === "record-visit") {
        recordEdit(
          database,
          effect.designId,
          {
            before: effect.before,
            after: effect.after,
            materialUses: effect.materialUses,
          },
          effect.now,
        );
        return;
      }

      // One write per effect, whatever the owner changed; the write answers
      // once, and each declared change gets its own outcome event.
      const written = writeDesign(database, effect.designId, effect.changes, effect.now);

      for (const outcome of writeOutcome({ ...effect, result: written })) {
        dispatch(outcome);
      }
    },
    [database, moveToTrash],
  );

  const [state, dispatch] = useReducerRunner(
    editDesignReducer,
    () => createInitialEditDesignState(designId),
    perform,
  );

  const send = useCallback(
    (gesture: EditDesignGesture) => dispatch(stampedEvent(gesture, Date.now())),
    [dispatch],
  );

  return [state, send];
}
