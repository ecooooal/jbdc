import { useCallback } from "react";
import { useDatabase } from "@/features/database/react";
import { useReducerRunner } from "@/shared/hooks/use-reducer-runner";
import {
  createInitialTaxonomyListState,
  taxonomyListReducer,
  type TaxonomyListEffect,
  type TaxonomyListEvent,
  type TaxonomyListState,
} from "./list-reducer";
import { deleteCategory, deleteCollection } from "./records";

/**
 * Runs the taxonomy list's reducer and the one write it asks for. The removal
 * is synchronous and silent: the live management read observes the row leave,
 * so the sheet closes first and the row disappears without an outcome to fold.
 * A row already gone answers `entry-missing` and there is nothing left to show.
 */
export function useTaxonomyList(): readonly [
  TaxonomyListState,
  (event: TaxonomyListEvent) => void,
] {
  const database = useDatabase();

  const perform = useCallback(
    (effect: TaxonomyListEffect) => {
      if (effect.kind === "category") {
        deleteCategory(database, effect.id);
        return;
      }

      deleteCollection(database, effect.id);
    },
    [database],
  );

  return useReducerRunner(taxonomyListReducer, createInitialTaxonomyListState, perform);
}
