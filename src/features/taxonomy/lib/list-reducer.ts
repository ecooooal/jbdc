/** The two lists the management screen maintains. */
export type TaxonomyEntryKind = "category" | "collection";

/** The new-entry sheet while it is open: which list, and what has been typed. */
export type NewEntryDraftState = {
  kind: TaxonomyEntryKind | null;
  name: string;
  year: string;
  error: string | null;
};

/**
 * The taxonomy list's decisions: the one new-entry sheet and the one delete
 * question. Both are state, not component booleans, so closing either has one
 * rule and a refusal keeps what the Owner typed.
 */
export type TaxonomyListState = {
  newEntry: NewEntryDraftState;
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
  | { type: "delete-requested"; kind: TaxonomyEntryKind; id: string }
  | { type: "delete-dismissed" }
  | { type: "delete-confirmed" };

/** The work a confirmed delete asks the runner for: one entry, by id. */
export type TaxonomyListEffect = {
  type: "remove-entry";
  kind: TaxonomyEntryKind;
  id: string;
};

export type TaxonomyListResult = {
  state: TaxonomyListState;
  effects: TaxonomyListEffect[];
};

/** A screen that has opened neither sheet. */
export function createInitialTaxonomyListState(): TaxonomyListState {
  return { newEntry: blankDraft(), confirming: null };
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
 * message; a completed create or a close drops the draft. The trash control
 * asks about one row, Keep or any dismiss writes nothing, and Delete closes the
 * question and declares the one removal.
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
