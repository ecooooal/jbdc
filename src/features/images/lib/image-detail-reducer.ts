import type { ImageKind } from "@/features/database";
import { armedDeleteReducer, type ArmedDeleteState } from "./armed-delete-reducer";
import type { Image } from "./images";
import type { ImageRemoveNoteChange } from "./note-records";
import type { ImageRemoveResult } from "./records";

/**
 * The image detail's decisions: the Image it opened — null when it is closed —
 * whether Remove has asked its one question, whether the last removal answered
 * that it did not land, and the note its two-step delete armed. The opened
 * Image is the visit's baseline for its one net `image_change`; the kind the
 * pills read stays the live read, so no current copy is kept here. The Design
 * rides here so the effects name it, exactly as the gallery's do.
 */
export type ImageDetailState = {
  /** The Design whose image the image detail shows; every effect names it. */
  designId: string;
  /** The Image the visit opened on, as it was; null when the detail is closed. */
  opened: Image | null;
  confirmingRemoval: boolean;
  /** The last removal did not store, so the image stays open with its reason. */
  removeFailed: boolean;
  /** The armed-delete slice: the note whose first delete press armed it, or null. */
  armedNoteId: ArmedDeleteState;
};

/** What the owner did in the image detail, and what a write answered it. */
export type ImageDetailEvent =
  | { type: "image-opened"; image: Image }
  | { type: "detail-closed"; image: Image; now: number }
  | { type: "kind-pressed"; kind: ImageKind }
  | { type: "remove-pressed" }
  | { type: "remove-cancelled" }
  | { type: "remove-confirmed" }
  | { type: "remove-stored"; imageId: string }
  | { type: "remove-failed"; imageId: string }
  | { type: "image-note-delete-pressed"; noteId: string };

/**
 * The events a component sends: the close's time is left to the hook, the way
 * the Edit screen leaves its visit's time to `useEditVisit`.
 */
export type ImageDetailGesture =
  | Exclude<ImageDetailEvent, { type: "detail-closed" }>
  | Omit<Extract<ImageDetailEvent, { type: "detail-closed" }>, "now">;

/** The image detail's one clock: the component sends the close, the hook dates it. */
export function stampedImageDetailEvent(
  gesture: ImageDetailGesture,
  now: number,
): ImageDetailEvent {
  return gesture.type === "detail-closed" ? { ...gesture, now } : gesture;
}

/** The writes the image detail asks for, as data for its thin runner. */
export type ImageDetailEffect =
  | { type: "reclassify-image"; designId: string; imageId: string; to: ImageKind }
  | { type: "remove-image"; designId: string; imageId: string }
  | { type: "remove-image-note"; designId: string; change: ImageRemoveNoteChange }
  | {
      type: "record-image-reclassification";
      designId: string;
      /** The Image the visit opened on; its kind is the before-state. */
      before: Image;
      /** The live Image at the close; its kind is the after-state. */
      after: Image;
      /** The close's time, which becomes the Event's `createdAt`. */
      now: number;
    };

/** What one image detail event settled and the writes it asked for. */
export type ImageDetailResult = {
  state: ImageDetailState;
  effects: ImageDetailEffect[];
};

/** Before the owner taps an image there is nothing to show. */
export function createInitialImageDetailState(designId: string): ImageDetailState {
  return {
    designId,
    opened: null,
    confirmingRemoval: false,
    removeFailed: false,
    armedNoteId: null,
  };
}

/**
 * What one removal's ending owes the image detail: a stored removal closes it,
 * while every other ending keeps the image open and says the removal did not
 * land. The fold is total over the write's own answers, which never throw.
 */
export function removeImageOutcome(imageId: string, ending: ImageRemoveResult): ImageDetailEvent[] {
  return ending.kind === "stored"
    ? [{ type: "remove-stored", imageId }]
    : [{ type: "remove-failed", imageId }];
}

/**
 * The image detail's decisions. It opens on the tapped Image and keeps it as
 * the visit's baseline, closing back to nothing while keeping the Design its
 * effects name. A kind pill writes one reclassification of the open image at
 * once and does not copy the kind here: the live read is the current kind, and
 * `reclassifyImage` treats the same kind again as no change. Remove asks once: the
 * press raises the question and only a confirm that answers it deletes, so a
 * stray confirm with no question showing writes nothing, and a second answer
 * cannot repeat the delete. A confirm keeps the image open until the write
 * answers: only a stored removal closes it, while a failure keeps it and says
 * so, so a failed removal never looks like a successful one.
 *
 * A note's trash follows the armed-delete slice: the first press arms one row
 * and a second press on it declares one removal, whose ending owes no event
 * because the live read drops the row. The close clears the arming with the
 * rest of the visit, so a reopened detail never deletes on its first press.
 *
 * The close records the visit's one net reclassification: the kind it opened on
 * against the live kind it closed on. A same-kind close records nothing, and a
 * stored removal already closed the visit, so its close adds no reclassification
 * on top of the removal. Backgrounding is not a close and never reaches here.
 */
export function imageDetailReducer(
  state: ImageDetailState,
  event: ImageDetailEvent,
): ImageDetailResult {
  switch (event.type) {
    case "image-opened":
      return {
        state: {
          designId: state.designId,
          opened: event.image,
          confirmingRemoval: false,
          removeFailed: false,
          armedNoteId: null,
        },
        effects: [],
      };

    case "detail-closed": {
      const opened = state.opened;
      const reclassified =
        opened !== null && opened.id === event.image.id && opened.kind !== event.image.kind;

      return {
        state: createInitialImageDetailState(state.designId),
        effects: reclassified
          ? [
              {
                type: "record-image-reclassification" as const,
                designId: state.designId,
                before: opened,
                after: event.image,
                now: event.now,
              },
            ]
          : [],
      };
    }

    case "kind-pressed":
      return state.opened
        ? {
            state,
            effects: [
              {
                type: "reclassify-image",
                designId: state.designId,
                imageId: state.opened.id,
                to: event.kind,
              },
            ],
          }
        : { state, effects: [] };

    case "remove-pressed":
      return state.opened
        ? { state: { ...state, confirmingRemoval: true, removeFailed: false }, effects: [] }
        : { state, effects: [] };

    case "remove-cancelled":
      return { state: { ...state, confirmingRemoval: false }, effects: [] };

    case "remove-confirmed":
      // The image stays open until the write answers it; only the question
      // closes here, so the failure has something to keep.
      return state.opened && state.confirmingRemoval
        ? {
            state: { ...state, confirmingRemoval: false },
            effects: [{ type: "remove-image", designId: state.designId, imageId: state.opened.id }],
          }
        : { state, effects: [] };

    case "remove-stored":
      return state.opened?.id === event.imageId
        ? { state: createInitialImageDetailState(state.designId), effects: [] }
        : { state, effects: [] };

    case "remove-failed":
      return state.opened?.id === event.imageId
        ? {
            state: { ...state, confirmingRemoval: false, removeFailed: true },
            effects: [],
          }
        : { state, effects: [] };

    case "image-note-delete-pressed": {
      if (!state.opened) return { state, effects: [] };

      // The armed-delete slice owns the press rule: its first press arms the
      // row, and a second press on that row answers the id it confirms. The
      // live read drops the row once that removal lands.
      const press = armedDeleteReducer(state.armedNoteId, {
        type: "delete-pressed",
        noteId: event.noteId,
      });
      const next = { ...state, armedNoteId: press.state };
      const confirmed = press.confirmedNoteId;

      return confirmed === null
        ? { state: next, effects: [] }
        : {
            state: next,
            effects: [
              {
                type: "remove-image-note",
                designId: state.designId,
                change: { kind: "remove-note", noteId: confirmed },
              },
            ],
          };
    }
  }
}
