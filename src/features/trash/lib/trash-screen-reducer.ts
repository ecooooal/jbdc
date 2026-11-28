/**
 * The Trash screen's one decision: which removed Design the purge question is
 * about. The question is state, not a component boolean, so a dismiss has one
 * rule and the confirm declares exactly one purge.
 */
export type TrashScreenState = {
  /** The row the question is about, or null while no question is open. */
  confirming: { designId: string } | null;
};

/** What happened to the screen, as a fact. */
export type TrashScreenEvent =
  | { type: "delete-requested"; designId: string }
  | { type: "delete-dismissed" }
  | { type: "delete-confirmed" };

/** The work a confirmed purge asks the runner for: one Design, by id. */
export type TrashScreenEffect = {
  type: "purge-design";
  designId: string;
};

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
 * declares nothing, so a stale sheet cannot purge twice.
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
  }
}
