import { useCallback } from "react";
import { useDatabase } from "@/features/database/react";
import { useImageStore } from "@/features/images/react";
import { useReducerRunner } from "@/shared/hooks/use-reducer-runner";
import { purgeDesign } from "./records";
import {
  createInitialTrashScreenState,
  trashScreenReducer,
  type TrashScreenEffect,
  type TrashScreenEvent,
  type TrashScreenState,
} from "./trash-screen-reducer";

/**
 * Runs the Trash screen's reducer and the one write it asks for. The purge is
 * synchronous and silent: the live read observes the row leave, so the
 * question closes first and the row disappears without an outcome to fold. A
 * surface rendered without an Image store cannot release the Design's files,
 * so it skips the purge rather than orphaning them.
 */
export function useTrashScreen(): readonly [TrashScreenState, (event: TrashScreenEvent) => void] {
  const database = useDatabase();
  const store = useImageStore();

  const perform = useCallback(
    (effect: TrashScreenEffect) => {
      if (!store) return;

      purgeDesign(database, effect.designId, store);
    },
    [database, store],
  );

  return useReducerRunner(trashScreenReducer, createInitialTrashScreenState, perform);
}
