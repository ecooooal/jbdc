import { useCallback } from "react";
import { useDatabase } from "@/features/database/react";
import { useImageStore } from "@/features/images/react";
import { useReducerRunner } from "@/shared/hooks/use-reducer-runner";
import { purgeDesign, restoreDesign } from "./records";
import {
  createInitialTrashScreenState,
  trashScreenReducer,
  type TrashScreenEffect,
  type TrashScreenEvent,
  type TrashScreenState,
} from "./trash-screen-reducer";

/**
 * Runs the Trash screen's reducer and the writes it asks for. Both writes are
 * synchronous and silent: the live read observes the row leave, so the question
 * closes first and the row disappears without an outcome to fold. A surface
 * rendered without an Image store leaves the Design's files in the store, like
 * a release the store refused, rather than blocking the purge.
 */
export function useTrashScreen(): readonly [TrashScreenState, (event: TrashScreenEvent) => void] {
  const database = useDatabase();
  const store = useImageStore();

  const perform = useCallback(
    (effect: TrashScreenEffect) => {
      switch (effect.type) {
        case "restore-design":
          restoreDesign(database, effect.designId);
          return;

        case "purge-design":
          purgeDesign(database, effect.designId, store);
          return;
      }
    },
    [database, store],
  );

  return useReducerRunner(trashScreenReducer, createInitialTrashScreenState, perform);
}
