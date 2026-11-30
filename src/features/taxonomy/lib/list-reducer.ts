import type { TaxonomyEntryKind } from "./records";

/** The two lists the management screen maintains. */
export type { TaxonomyEntryKind };

/** The new-entry sheet while it is open: which list, and what has been typed. */
export type NewEntryDraftState = {
  kind: TaxonomyEntryKind | null;
  name: string;
  year: string;
  error: string | null;
};

/**
 * The edit sheet while it is open: the row it was opened on, the draft its
 * fields report, and the one refusal. The year is kept as typed; the composed
 * write reads it with `collectionYearFromInput`.
 */
export type EditEntryDraftState = {
  kind: TaxonomyEntryKind;
  id: string;
  name: string;
  year: string;
  error: string | null;
};

/**
 * The taxonomy list's decisions: the one new-entry sheet, the one edit sheet,
 * and the one delete question. All three are state, not component booleans, so
 * closing any has one rule and a refusal keeps what the Owner typed.
 */
export type TaxonomyListState = {
  newEntry: NewEntryDraftState;
  /** The row the edit sheet is open on, or null while no sheet is open. */
  editing: EditEntryDraftState | null;
  /** The row the delete question is about, or null while no question is open. */
  confirming: { kind: TaxonomyEntryKind; id: string } | null;
};

/** What happened to the list, as a fact. */
export type TaxonomyListEvent =
  | { type: "new-entry-opened"; kind: TaxonomyEntryKind }
  | { type: "new-entry-closed" }
  | { type: "new-entry-name-changed"; name: string }
  | { type: "new-entry-year-changed"; year: string }
  | { type: "new-entry-created" }
  | { type: "new-entry-refused"; message: string }
  | {
      type: "edit-requested";
      kind: TaxonomyEntryKind;
      id: string;
      name: string;
      year: number | null;
    }
  | { type: "edit-name-changed"; name: string }
  | { type: "edit-year-changed"; year: string }
  | { type: "edit-save-pressed" }
  | { type: "edit-stored" }
  | { type: "edit-missing" }
  | { type: "edit-refused"; message: string }
  | { type: "edit-dismissed" }
  | { type: "delete-requested"; kind: TaxonomyEntryKind; id: string }
  | { type: "delete-dismissed" }
  | { type: "delete-confirmed" };

/** The work the list asks the runner for: one removal, or one composed rename. */
export type TaxonomyListEffect =
  | { type: "remove-entry"; kind: TaxonomyEntryKind; id: string }
  | {
      type: "rename-entry";
      kind: TaxonomyEntryKind;
      id: string;
      name: string;
      /** The year field as typed; the composed write reads it. */
      year: string;
    };

export type TaxonomyListResult = {
  state: TaxonomyListState;
  effects: TaxonomyListEffect[];
};

/** A screen that has opened neither sheet. */
export function createInitialTaxonomyListState(): TaxonomyListState {
  return { newEntry: blankDraft(), editing: null, confirming: null };
}

function blankDraft(): NewEntryDraftState {
  return { kind: null, name: "", year: "", error: null };
}

function only(state: TaxonomyListState): TaxonomyListResult {
  return { state, effects: [] };
}

/**
 * The list's rules. Opening the new-entry sheet for either list starts a blank
 * draft with the kind remembered; a refusal keeps the sheet and the draft and
 * records the message where the fields were; editing either field clears that
 * message; a completed create or a close drops the draft. Opening a row's edit
 * sheet prefills its name and, for a Collection, its year; Save always declares
 * the rename, a stored one closes the sheet, and a refusal keeps the draft and
 * names its message. The trash control asks about one row, Keep or any dismiss
 * writes nothing, and Delete closes the question and declares the one removal.
 */
export function taxonomyListReducer(
  state: TaxonomyListState,
  event: TaxonomyListEvent,
): TaxonomyListResult {
  switch (event.type) {
    case "new-entry-opened":
      return only({ ...state, newEntry: { kind: event.kind, name: "", year: "", error: null } });

    case "new-entry-closed":
      return only({ ...state, newEntry: blankDraft() });

    case "new-entry-name-changed":
      return only({ ...state, newEntry: { ...state.newEntry, name: event.name, error: null } });

    case "new-entry-year-changed":
      return only({ ...state, newEntry: { ...state.newEntry, year: event.year, error: null } });

    case "new-entry-created":
      return only({ ...state, newEntry: blankDraft() });

    case "new-entry-refused":
      return only({ ...state, newEntry: { ...state.newEntry, error: event.message } });

    case "edit-requested":
      return only({
        ...state,
        editing: {
          kind: event.kind,
          id: event.id,
          name: event.name,
          year: event.year === null ? "" : String(event.year),
          error: null,
        },
      });

    case "edit-name-changed":
      if (!state.editing) return only(state);

      return only({
        ...state,
        editing: { ...state.editing, name: event.name, error: null },
      });

    case "edit-year-changed":
      if (!state.editing) return only(state);

      return only({
        ...state,
        editing: { ...state.editing, year: event.year, error: null },
      });

    case "edit-save-pressed": {
      const editing = state.editing;

      if (!editing) return only(state);

      return {
        state,
        effects: [
          {
            type: "rename-entry",
            kind: editing.kind,
            id: editing.id,
            name: editing.name,
            year: editing.year,
          },
        ],
      };
    }

    case "edit-stored":
    case "edit-missing":
      return only({ ...state, editing: null });

    case "edit-refused":
      if (!state.editing) return only(state);

      return only({
        ...state,
        editing: { ...state.editing, error: event.message },
      });

    case "edit-dismissed":
      return only({ ...state, editing: null });

    case "delete-requested":
      return only({ ...state, confirming: { kind: event.kind, id: event.id } });

    case "delete-dismissed":
      return only({ ...state, confirming: null });

    case "delete-confirmed": {
      const confirming = state.confirming;

      if (!confirming) return only(state);

      return {
        state: { ...state, confirming: null },
        effects: [{ type: "remove-entry", ...confirming }],
      };
    }
  }
}
