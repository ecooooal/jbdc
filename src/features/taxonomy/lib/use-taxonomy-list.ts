import { useDatabase } from "@/features/database/react";
import { useReducerRunner } from "@/shared/hooks/use-reducer-runner";
import {
  createInitialTaxonomyListState,
  taxonomyListReducer,
  type TaxonomyListEffect,
  type TaxonomyListEvent,
  type TaxonomyListState,
} from "./list-reducer";
import {
  deleteCategory,
  deleteCollection,
  InvalidCollectionYearError,
  InvalidTaxonomyNameError,
  type RenameEntry,
} from "./records";

/**
 * Runs the taxonomy list's reducer and the writes it asks for. A removal is
 * synchronous and silent: the live management read observes the row leave, so
 * the sheet closes first and the row disappears without an outcome to fold. A
 * rename goes through the route's composed write — the rename and the Designs
 * search-text rebuild in one transaction — and its answer decides whether the
 * edit sheet closes or keeps its draft and refusal. A row already gone answers
 * `entry-missing` and there is nothing left to show.
 */
export function useTaxonomyList(
  renameEntry: RenameEntry,
): readonly [TaxonomyListState, (event: TaxonomyListEvent) => void] {
  const database = useDatabase();

  const perform = (effect: TaxonomyListEffect, dispatch: (event: TaxonomyListEvent) => void) => {
    if (effect.type === "remove-entry") {
      if (effect.kind === "category") {
        deleteCategory(database, effect.id);
        return;
      }

      deleteCollection(database, effect.id);
      return;
    }

    try {
      const renamed = renameEntry(effect.kind, effect.id, {
        name: effect.name,
        year: effect.year,
      });

      dispatch(renamed ? { type: "edit-stored" } : { type: "edit-missing" });
    } catch (caught) {
      if (
        caught instanceof InvalidTaxonomyNameError ||
        caught instanceof InvalidCollectionYearError
      ) {
        dispatch({ type: "edit-refused", message: caught.message });
        return;
      }

      throw caught;
    }
  };

  return useReducerRunner(taxonomyListReducer, createInitialTaxonomyListState, perform);
}
