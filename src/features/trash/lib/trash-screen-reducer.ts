/**
 * The Trash screen's decisions: which removed Design the purge question is
 * about, and which one Restore asks the runner to return. The question is
 * state, not a component boolean, so a dismiss has one rule and the confirm
 * declares exactly one purge. Restore declares one write and changes no state;
 * the live read removes the row when it lands.
 */
export type TrashScreenState = {
  /** The row the question is about, or null while no question is open. */
  confirming: { designId: string } | null;
};

/** What happened to the screen, as a fact. */
export type TrashScreenEvent =
  | { type: "delete-requested"; designId: string }
  | { type: "delete-dismissed" }
  | { type: "delete-confirmed" }
  | { type: "restore-requested"; designId: string };

/**
 * The work a Restore or a confirmed purge asks the runner for: one Design, by
 * id.
 */
export type TrashScreenEffect =
  { type: "purge-design"; designId: string } | { type: "restore-design"; designId: string };

export type TrashScreenResult = {
  state: TrashScreenState;
  effects: TrashScreenEffect[];
};

/** A screen that has asked nothing. */
export function createInitialTrashScreenState(): TrashScreenState {
  return { confirming: null };
}

function only(state: TrashScreenState): TrashScreenResult {
  return { state, effects: [] };
}

/**
 * The Trash screen's rules. A row's trash control asks about that one Design
 * and writes nothing; asking about another replaces the question. Keep or any
 * dismiss closes it and writes nothing, while Delete closes it and declares
 * the one purge of the Design it was about. A confirm with no question open
 * declares nothing, so a stale sheet cannot purge twice. A row's Restore
 * declares the one restore of that Design and writes nothing.
 */
export function trashScreenReducer(
  state: TrashScreenState,
  event: TrashScreenEvent,
): TrashScreenResult {
  switch (event.type) {
    case "delete-requested":
      return only({ ...state, confirming: { designId: event.designId } });

    case "delete-dismissed":
      return only({ ...state, confirming: null });

    case "delete-confirmed": {
      const confirming = state.confirming;

      if (!confirming) return only(state);

      return {
        state: { ...state, confirming: null },
        effects: [{ type: "purge-design", designId: confirming.designId }],
      };
    }

    case "restore-requested":
      return {
        state,
        effects: [{ type: "restore-design", designId: event.designId }],
      };
  }
}
