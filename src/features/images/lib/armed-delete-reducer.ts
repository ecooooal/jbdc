/**
 * The armed row of the two-step delete: the Image note whose first trash press
 * armed it, or null while none waits. It is id-only — the row itself stays in
 * the live read — and a surface holds it as one field of its own state.
 */
export type ArmedDeleteState = string | null;

/** The owner pressed one row's trash control. */
export type ArmedDeleteEvent = { type: "delete-pressed"; noteId: string };

/**
 * What a press settled: the id still armed, and the id a confirming press
 * answered for removal — null while the press only armed its row.
 */
export type ArmedDeleteResult = {
  state: ArmedDeleteState;
  confirmedNoteId: string | null;
};

/**
 * A press on the armed row confirms its removal and disarms it; any other press
 * arms the pressed row, replacing whatever was armed. The slice owns this press
 * rule only — each surface keeps its own close and selection disarms.
 */
export function armedDeleteReducer(
  state: ArmedDeleteState,
  event: ArmedDeleteEvent,
): ArmedDeleteResult {
  if (state !== event.noteId) return { state: event.noteId, confirmedNoteId: null };

  return { state: null, confirmedNoteId: event.noteId };
}

/**
 * The slice with nothing armed. A close or a different selection calls this
 * rather than forging a press fact the slice never received; the clearing rule
 * stays here, beside the press rule that owns the arming.
 */
export function clearArmedDelete(_state: ArmedDeleteState): ArmedDeleteState {
  return null;
}
