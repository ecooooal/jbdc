/**
 * The one panel a form can open to create an entry by name without leaving it.
 * No entry kind lives here: a caller keeps whatever else its picker needs and
 * holds this slice as one field of its own state.
 */
export type InlineCreationState = {
  open: boolean;
  name: string;
  error: string | null;
};

/** What happened to the panel — five facts, and no knowledge of what is created. */
export type InlineCreationEvent =
  | { type: "opened" }
  | { type: "closed" }
  | { type: "name-changed"; name: string }
  | { type: "created"; id: string }
  | { type: "refused"; message: string };

export function createInitialInlineCreationState(): InlineCreationState {
  return { open: false, name: "", error: null };
}

/**
 * Clear a recorded refusal without disturbing what the owner typed or whether
 * the panel is open. A caller editing another field of the same panel uses
 * this rather than inventing a fact the slice never received: the clearing
 * rule stays here, beside the facts that trigger it.
 */
export function clearInlineRefusal(state: InlineCreationState): InlineCreationState {
  return { ...state, error: null };
}

/**
 * A refusal records its message only: the name the owner typed and the open
 * panel stay, so the refusal can be read and corrected in place. Opening or
 * completing a create drops the draft; changing the name clears the message.
 */
export function inlineCreationReducer(
  state: InlineCreationState,
  event: InlineCreationEvent,
): InlineCreationState {
  switch (event.type) {
    case "opened":
      return { open: true, name: "", error: null };
    case "closed":
    case "created":
      return createInitialInlineCreationState();
    case "name-changed":
      return clearInlineRefusal({ ...state, name: event.name });
    case "refused":
      return { ...state, error: event.message };
  }
}
