import type { ImageKind } from "@/features/database";
import {
  armedDeleteReducer,
  clearArmedDelete,
  type ArmedDeleteState,
} from "./armed-delete-reducer";
import type { ImagePickResult, ImageSource } from "./image-picker";
import type {
  ImageAddNoteChange,
  ImageAddNoteResult,
  ImageRemoveNoteChange,
  ImageRemoveNoteResult,
} from "./note-records";
import type { ImageAttachResult } from "./records";

/**
 * One image as the journey reads it: what it is and the stage it belongs to.
 * The gallery never stores a row; a selection is an id and the live read
 * supplies the rest.
 */
export type GalleryImage = {
  id: string;
  kind: ImageKind;
};

/** One stage of the journey: its kind and its images, oldest first. */
export type GalleryStage = {
  kind: ImageKind;
  images: readonly GalleryImage[];
};

/** Which way the pager moved. */
export type SwipeDirection = "next" | "previous";

/**
 * The inline note composer, bound to the image it was opened on. The draft and
 * its image travel together, so changing the image drops a half-written note
 * rather than carrying it to a picture it was not written for.
 */
export type ImageNoteComposer = {
  imageId: string;
  draft: string;
};

/**
 * The plus card's sheet: the stage it was opened from, waiting for the owner to
 * choose where the files come from. The stage rides on the sheet, so the write
 * lands on the stage the card sat on even if a live read moves the gallery
 * meanwhile.
 */
export type AttachSheetState = {
  kind: ImageKind;
};

/**
 * The one line the stage block reads after an attach: the camera's permission
 * was refused, which is worth saying exactly; the write did not take, which is
 * the one line about the images; or some picked files were already on the
 * Design, which is a count rather than a failure. A cancel says nothing, so it
 * never becomes a notice.
 */
export type AttachNotice =
  { kind: "camera-denied" } | { kind: "could-not-add" } | { kind: "already-added"; count: number };

/**
 * The gallery's decisions: which stage the stage block shows, whether its row
 * is open, which image the pager shows, the notice the last attach left,
 * whether the source sheet is open, whether the notes sheet is open, the inline
 * note composer, and the armed delete row. The selections are ids; the live
 * list derives the rows.
 */
export type GalleryState = {
  /** The Design this gallery shows; every effect names it. */
  designId: string;
  kind: ImageKind;
  imageId: string | null;
  /**
   * The stage the owner chose while it was empty, still waiting for its first
   * image. It keeps the block there while the Cover would pull it elsewhere; any
   * selection, or a read that fills it, clears it.
   */
  awaitingKind: ImageKind | null;
  /**
   * Whether the active stage's image row is open. It starts open; only a stage
   * press turns it, because a swipe or a read moves the active card without
   * changing whether the row is open.
   */
  stageRowOpen: boolean;
  /**
   * The notice the last attach left, or null when it left no notice or none was
   * tried. The stage is exactly as it was, so the block says what happened
   * rather than a failed write reading as a cancel; a new attach press or a
   * stage press clears it.
   */
  attachNotice: AttachNotice | null;
  /** The plus card's source sheet: its stage while it is open; null when closed. */
  attachSheet: AttachSheetState | null;
  /** Whether the current image's notes sheet is open. */
  notesSheetOpen: boolean;
  /** The expanded inline note composer for the current image; null when collapsed. */
  imageNoteComposer: ImageNoteComposer | null;
  /** The armed-delete slice: the note whose first delete press armed it, or null. */
  armedNoteId: ArmedDeleteState;
};

/**
 * The writes the gallery asks for, as data for its thin runner. A note is
 * declared where the state that names it lives: the composer holds its image
 * and words, and a note row holds its id. The Design and the change ride the
 * effect, so the runner calls its write without building anything itself.
 * A source choice declares a pick-and-attach instead of a change: the files are
 * unknown until the picker answers, so the effect names the Design, the stage,
 * and the source, and the runner builds the attach from what the picker
 * returned.
 */
export type GalleryEffect =
  | { type: "attach-images"; designId: string; kind: ImageKind; source: ImageSource }
  | { type: "add-image-note"; designId: string; change: ImageAddNoteChange }
  | { type: "remove-image-note"; designId: string; change: ImageRemoveNoteChange };

/** What one gallery event settled and the writes it asked for. */
export type GalleryResult = {
  state: GalleryState;
  effects: GalleryEffect[];
};

/** What the owner did to the gallery. */
export type GalleryGesture =
  | { type: "stage-pressed"; kind: ImageKind }
  | { type: "image-pressed"; imageId: string }
  | { type: "page-settled"; imageId: string }
  | { type: "hero-swiped"; direction: SwipeDirection };

/**
 * Every fact the gallery handles, in three parts: the facts a component sends,
 * stated once in `GalleryFact`; the facts only the runner reports; and a
 * gesture carrying the live journey. The bare gesture arm is excluded from the
 * facts because the reducer's gesture cases read the stages the rule needs —
 * the reducer is pure and cannot read the catalog — the way `now` rides on an
 * event that must time itself.
 */
export type GalleryEvent =
  | Exclude<GalleryFact, GalleryGesture>
  | { type: "images-read"; stages: readonly GalleryStage[]; cover: string | null }
  | { type: "attach-noticed"; notice: AttachNotice }
  | { type: "image-note-added"; imageId: string }
  | (GalleryGesture & { stages: readonly GalleryStage[] });

/**
 * Every fact a component can send the gallery. A gesture names what the owner
 * did; the door attaches the live journey the reducer needs. The facts only the
 * runner reports — a read, the attach notice, a stored note — are absent, so a
 * component cannot forge one.
 */
export type GalleryFact =
  | GalleryGesture
  | { type: "attach-pressed"; kind: ImageKind }
  | { type: "attach-source-pressed"; source: ImageSource }
  | { type: "attach-sheet-closed" }
  | { type: "image-note-composer-opened" }
  | { type: "image-note-composer-closed" }
  | { type: "image-note-draft-changed"; draft: string }
  | { type: "image-note-save-pressed" }
  | { type: "image-note-delete-pressed"; noteId: string }
  | { type: "notes-button-pressed" }
  | { type: "notes-sheet-closed" }
  | { type: "image-detail-closed" };

/** The picker's answer that picked no file: a change of mind, or a refused permission. */
type PickEnding = Extract<ImagePickResult, { kind: "cancelled" } | { kind: "denied" }>;

/** One attempt to attach: the picker's answer, or the write's own answer for an attach. */
type GalleryAttachAttempt = {
  type: "attach";
  ending: PickEnding | ImageAttachResult;
};

/** One declared note, bound to the image it belongs to. */
type GalleryAddNoteAttempt = {
  type: "add-note";
  change: ImageAddNoteChange;
  ending: ImageAddNoteResult;
};

/** One declared note removal. */
type GalleryRemoveNoteAttempt = {
  type: "remove-note";
  change: ImageRemoveNoteChange;
  ending: ImageRemoveNoteResult;
};

/**
 * One gallery write attempt: the change the gallery declared where its fold
 * reads it, and the ending it observed. Each write's ending is that write's own
 * answer for its change kind, plus the picker's answer for an attach, because
 * the write narrows the rest at its interface and answers a failed store
 * instead of throwing. The fold is therefore total and has no branch for
 * an ending its write cannot produce, and needs no guard to tell the writes
 * apart.
 */
export type GalleryWriteAttempt =
  GalleryAttachAttempt | GalleryAddNoteAttempt | GalleryRemoveNoteAttempt;

/**
 * What an attach owes: a cancel says nothing — the live read carries the
 * landing, and a change of mind is not a notice — while a denied permission
 * says the camera is off and every other miss says the images did not land. A
 * stored attach that skipped files says how many the Design already had; with
 * no skips the live read is the only news.
 */
function attachOutcome({ ending }: GalleryAttachAttempt): GalleryEvent[] {
  switch (ending.kind) {
    case "cancelled":
      return [];
    case "stored":
      return ending.skipped > 0
        ? [{ type: "attach-noticed", notice: { kind: "already-added", count: ending.skipped } }]
        : [];
    case "denied":
      return [{ type: "attach-noticed", notice: { kind: "camera-denied" } }];
    case "refused":
    case "design-missing":
    case "store-failed":
      return [{ type: "attach-noticed", notice: { kind: "could-not-add" } }];
  }
}

/**
 * What an add-note owes: only the stored note is an event, and its rule closes
 * the composer it was written in. A refusal and a missed row owe nothing, so
 * the composer keeps the owner's words.
 */
function addNoteOutcome({ change, ending }: GalleryAddNoteAttempt): GalleryEvent[] {
  switch (ending.kind) {
    case "image-note-stored":
      return [{ type: "image-note-added", imageId: change.imageId }];
    case "refused":
    case "design-missing":
    case "image-missing":
      return [];
  }
}

/**
 * What a remove-note owes: nothing, whatever the ending. The live read drops
 * the row when the write lands, and a note still on screen simply stays, so the
 * owner is never shown an invented error.
 */
function removeNoteOutcome({ ending }: GalleryRemoveNoteAttempt): GalleryEvent[] {
  switch (ending.kind) {
    case "image-note-removed":
    case "image-note-missing":
    case "design-missing":
      return [];
  }
}

/**
 * The one place a gallery write's answer becomes the events the gallery
 * handles: the declared write plus the ending it observed, folded to the events
 * that ending owes. A runner calls this once per write and dispatches whatever
 * comes back, so each write's policy is stated and tested without React, a
 * database, or a picker.
 */
export function writeOutcome(attempt: GalleryWriteAttempt): GalleryEvent[] {
  switch (attempt.type) {
    case "attach":
      return attachOutcome(attempt);
    case "add-note":
      return addNoteOutcome(attempt);
    case "remove-note":
      return removeNoteOutcome(attempt);
  }
}

/**
 * Before the first read there is no Cover, so the rail rests on the journey's
 * strongest stage. The read replaces this at once with the Cover's stage,
 * unless the owner has chosen an empty stage in the meantime.
 */
export function createInitialGalleryState(designId: string): GalleryState {
  return {
    designId,
    kind: "final",
    imageId: null,
    awaitingKind: null,
    stageRowOpen: true,
    attachNotice: null,
    attachSheet: null,
    notesSheetOpen: false,
    imageNoteComposer: null,
    armedNoteId: null,
  };
}

/** The stage the gallery is on, derived from the live list. */
export type GalleryView<Stage extends GalleryStage = GalleryStage> = {
  stage: Stage | null;
};

/** The live journey grouped into stages, in journey order. */
function locationOf(
  stages: readonly GalleryStage[],
  imageId: string | null,
): { kind: ImageKind; imageId: string } | null {
  if (!imageId) return null;

  for (const stage of stages) {
    if (stage.images.some((image) => image.id === imageId)) {
      return { kind: stage.kind, imageId };
    }
  }

  return null;
}

/** Every image across the journey, oldest to newest, so a swipe crosses stages. */
function journeyOf(stages: readonly GalleryStage[]): { kind: ImageKind; imageId: string }[] {
  return stages.flatMap((stage) =>
    stage.images.map((image) => ({ kind: stage.kind, imageId: image.id })),
  );
}

/** The image one step away, or null at the end of the journey. */
function step(
  stages: readonly GalleryStage[],
  imageId: string | null,
  direction: SwipeDirection,
): { kind: ImageKind; imageId: string } | null {
  const journey = journeyOf(stages);
  const index = journey.findIndex((candidate) => candidate.imageId === imageId);

  if (index < 0) return null;

  return journey[index + (direction === "next" ? 1 : -1)] ?? null;
}

/**
 * The stage the rail shows: the live stage for the gallery's chosen kind. The
 * pager's stage is not this one — it derives from the selected image through
 * `journeyView`. A pure derivation, so the component never repeats the
 * selection rule.
 */
export function galleryView<Stage extends GalleryStage>(
  stages: readonly Stage[],
  state: GalleryState,
): GalleryView<Stage> {
  return { stage: stages.find((candidate) => candidate.kind === state.kind) ?? null };
}

/** The flat journey and where the gallery is in it. */
export type JourneyView<Stage extends GalleryStage = GalleryStage> = {
  /** Every image in journey order, oldest first within each stage. */
  images: Stage["images"][number][];
  /** The selected image, or null while the chosen stage has none. */
  image: Stage["images"][number] | null;
  /** 1-based position across the journey; 0 when no image is selected. */
  position: number;
  count: number;
  /** The selected image's stage, or null when no image is selected. */
  stage: ImageKind | null;
};

/**
 * The pager's view of the live list: every image flattened in journey order,
 * with the selected image's stage and its position across the whole journey.
 * The stage comes from the selected image, never from a stage's own index, so
 * a reclassification moves the counter with the image.
 */
export function journeyView<Stage extends GalleryStage>(
  stages: readonly Stage[],
  state: GalleryState,
): JourneyView<Stage> {
  const images = stages.flatMap((stage) => stage.images);
  const index = state.imageId ? images.findIndex((image) => image.id === state.imageId) : -1;
  const image = index >= 0 ? images[index] : null;

  return {
    images,
    image,
    position: index + 1,
    count: images.length,
    stage: image?.kind ?? null,
  };
}

/** One tab in the stage block: its stage, its image count, and whether it is active. */
export type StageTab = {
  kind: ImageKind;
  count: number;
  active: boolean;
};

/** The stage block's four tabs, in journey order. */
export type StageTabsView = {
  tabs: StageTab[];
};

/**
 * The four stage tabs: every stage with the number of images it holds, and the
 * one the gallery is on marked active. The active tab follows the current
 * image and holds the empty stage the owner chose; it never reads the Cover.
 */
export function stageTabsView(stages: readonly GalleryStage[], state: GalleryState): StageTabsView {
  const active = galleryView(stages, state).stage;

  return {
    tabs: stages.map((stage) => ({
      kind: stage.kind,
      count: stage.images.length,
      active: stage.kind === active?.kind,
    })),
  };
}

/**
 * The active stage's row: its stage, its images oldest first, where each one
 * sits in the journey, and the image the pager shows.
 */
export type StageRowView<Stage extends GalleryStage = GalleryStage> = {
  kind: ImageKind | null;
  images: Stage["images"];
  /** Each image's 1-based position across the whole journey, in `images` order. */
  positions: number[];
  /** Every image in the journey: the positions' denominator, the counter's count. */
  count: number;
  selectedId: string | null;
};

/**
 * The row under the four cards: the active stage's images in journey order, the
 * image the pager shows, and where each of those images sits in the whole
 * journey. The positions read from the same flat journey the counter and the
 * pager count, so a stage never numbers its images in a system of its own. The
 * reducer owns whether the row is open; this view names what it would list, so
 * the component never repeats the selection rule.
 */
export function stageRowView<Stage extends GalleryStage>(
  stages: readonly Stage[],
  state: GalleryState,
): StageRowView<Stage> {
  const stage = galleryView(stages, state).stage;
  const journey = journeyView(stages, state);
  const images = stage?.images ?? [];

  return {
    kind: stage?.kind ?? null,
    images,
    positions: images.map(
      (image) => journey.images.findIndex((candidate) => candidate.id === image.id) + 1,
    ),
    count: journey.count,
    selectedId: state.imageId,
  };
}

/**
 * The state after a selection. The notes belong to one image, so the notes
 * sheet, the inline composer, and the armed delete all drop as soon as the
 * current image changes; staying on the same image — a reclassification, say —
 * keeps them.
 */
function selected(state: GalleryState, kind: ImageKind, imageId: string | null): GalleryState {
  if (imageId === state.imageId) return { ...state, kind, imageId };

  return {
    ...state,
    kind,
    imageId,
    notesSheetOpen: false,
    imageNoteComposer: null,
    armedNoteId: clearArmedDelete(state.armedNoteId),
  };
}

/** A result that asks for no write. */
function only(state: GalleryState): GalleryResult {
  return { state, effects: [] };
}

/**
 * The state after naming an image in the journey. A stage-row press and a page
 * settle share this rule: the live list says which stage holds the image, so a
 * reclassification cannot leave the selection and the counter disagreeing.
 */
function imageSelected(
  state: GalleryState,
  stages: readonly GalleryStage[],
  imageId: string,
): GalleryState {
  const located = locationOf(stages, imageId);

  return located
    ? { ...selected(state, located.kind, located.imageId), awaitingKind: null }
    : state;
}

/**
 * The state after a live read: keep the selected image while it exists, keep a
 * chosen empty stage while it is still empty, and otherwise open on the Cover.
 * It is a rule, not a moment: the gallery applies it to the state it renders on
 * the same pass that new rows arrive, so the first frame with images is already
 * on the Cover instead of an empty plate, and the reducer applies it to the
 * state it stores for later gestures.
 */
export function galleryAfterRead(
  state: GalleryState,
  stages: readonly GalleryStage[],
  cover: string | null,
): GalleryState {
  const kept = locationOf(stages, state.imageId);

  if (kept) return { ...selected(state, kept.kind, kept.imageId), awaitingKind: null };

  // The chosen empty stage keeps its place when a read arrives: it holds
  // the stage empty until its first image, then selects that image. Without
  // a chosen stage the Cover wins, so a gallery opened on no images still
  // follows the first Cover that appears.
  if (state.awaitingKind) {
    const chosen = stages.find((candidate) => candidate.kind === state.awaitingKind);
    const first = chosen?.images[0];

    return {
      ...selected(state, state.awaitingKind, first?.id ?? null),
      awaitingKind: first ? null : state.awaitingKind,
    };
  }

  const locatedCover = locationOf(stages, cover);

  return {
    ...selected(state, locatedCover?.kind ?? state.kind, locatedCover?.imageId ?? null),
    awaitingKind: null,
  };
}

/**
 * The gallery's decisions. It opens on the Cover; a later read keeps the
 * selected image while it exists — moving it to the stage its reclassification
 * gave it — and falls back to the Cover when it is gone. An empty stage the
 * owner chose stays chosen until its first image arrives. A stage press starts
 * that stage at its oldest image and opens its row, while pressing the active
 * stage toggles the row and keeps its image; a swipe walks the journey in
 * order, within a stage and then across the next filled one, stopping at either
 * end, and leaves the row open or closed as it was. A pager
 * settle selects the image it landed on, by the same rule as a thumb press. An
 * attach's notice is what the stage block reads until the owner tries again or
 * presses a stage, and it never moves the selection. The plus press
 * opens the source sheet on the stage the card sat on; a source row closes it
 * and declares the pick for that stage, so the files land where the card was
 * even if a read moved the gallery meanwhile, and closing the sheet declares
 * nothing. The notes button opens the current image's notes sheet; Add note
 * expands the inline composer, which collapses once its note lands while the
 * sheet stays open, and is dropped when the sheet closes or the owner moves on.
 * A delete press is the armed-delete slice's: its first press arms one row, and
 * a second press on that row declares one removal. Closing the sheet or the
 * image detail disarms it through the slice, so a return visit never deletes on
 * its first press. The result carries the writes
 * the event declares: a source choice declares its pick, the notes' own presses
 * declare their writes, and every other event declares none.
 */
export function galleryReducer(state: GalleryState, event: GalleryEvent): GalleryResult {
  switch (event.type) {
    case "images-read":
      return only(galleryAfterRead(state, event.stages, event.cover));

    case "stage-pressed": {
      // The active card is the same stage the gallery is on. Pressing it
      // toggles the row and leaves the selection alone; pressing another stage
      // selects its oldest image and opens the row.
      if (galleryView(event.stages, state).stage?.kind === event.kind) {
        return only({ ...state, stageRowOpen: !state.stageRowOpen, attachNotice: null });
      }

      const stage = event.stages.find((candidate) => candidate.kind === event.kind);
      const first = stage?.images[0] ?? null;

      return only({
        ...selected(state, event.kind, first?.id ?? null),
        awaitingKind: first ? null : event.kind,
        stageRowOpen: true,
        attachNotice: null,
      });
    }

    case "image-pressed":
    case "page-settled":
      return only(imageSelected(state, event.stages, event.imageId));

    case "hero-swiped": {
      const stepped = step(event.stages, state.imageId, event.direction);

      return only(
        stepped ? { ...selected(state, stepped.kind, stepped.imageId), awaitingKind: null } : state,
      );
    }

    case "attach-pressed":
      // The plus card names the stage it sits on, so the sheet and the write
      // cannot drift apart and the stage is derived once.
      return only({ ...state, attachNotice: null, attachSheet: { kind: event.kind } });

    case "attach-source-pressed": {
      // The choice is made against the stage the sheet opened on. With no
      // sheet open there is nothing to attach for, so the press says nothing.
      const sheet = state.attachSheet;

      if (!sheet) return only(state);

      return {
        state: { ...state, attachSheet: null },
        effects: [
          {
            type: "attach-images",
            designId: state.designId,
            kind: sheet.kind,
            source: event.source,
          },
        ],
      };
    }

    case "attach-sheet-closed":
      return only(state.attachSheet ? { ...state, attachSheet: null } : state);

    case "attach-noticed":
      return only({ ...state, attachNotice: event.notice });

    case "image-note-composer-opened":
      // A note needs the image it explains; with none selected there is nothing
      // to open the composer on. Add note lives in the notes sheet, so expanding
      // the composer leaves the sheet open beneath it.
      return only(
        state.imageId
          ? {
              ...state,
              imageNoteComposer: { imageId: state.imageId, draft: "" },
            }
          : state,
      );

    case "image-note-composer-closed":
      return only({ ...state, imageNoteComposer: null });

    case "image-note-draft-changed":
      return only(
        state.imageNoteComposer
          ? { ...state, imageNoteComposer: { ...state.imageNoteComposer, draft: event.draft } }
          : state,
      );

    case "image-note-save-pressed":
      // The composer stays open until the stored note's own event closes it, so
      // a refusal keeps the owner's words.
      return state.imageNoteComposer
        ? {
            state,
            effects: [
              {
                type: "add-image-note",
                designId: state.designId,
                change: {
                  kind: "add-note",
                  imageId: state.imageNoteComposer.imageId,
                  text: state.imageNoteComposer.draft,
                },
              },
            ],
          }
        : only(state);

    case "image-note-delete-pressed": {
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
        ? only(next)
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

    case "image-note-added": {
      // The note landed on the image the composer was opened for. A read that
      // moved the owner elsewhere has already dropped that composer, so only a
      // note for the open composer clears it; the sheet stays open so the list
      // shows what she just wrote.
      if (state.imageNoteComposer?.imageId !== event.imageId) return only(state);

      return only({ ...state, imageNoteComposer: null });
    }

    case "notes-button-pressed":
      // The pill opens the one sheet; there is no menu to toggle and the pill is
      // unreachable while the sheet is up, so a repeated press changes nothing.
      return only({ ...state, notesSheetOpen: true });

    case "notes-sheet-closed":
      // Every close — the control, a drag, the scrim, or Back — sends this one
      // fact. It drops the draft and the arming through the slice, so a return
      // visit starts collapsed and never deletes on its first press.
      return only({
        ...state,
        notesSheetOpen: false,
        imageNoteComposer: null,
        armedNoteId: clearArmedDelete(state.armedNoteId),
      });

    case "image-detail-closed":
      // One row is armed at a time, and closing the detail ends the arming
      // through the slice: a return visit must never delete on its first press.
      return only({ ...state, armedNoteId: clearArmedDelete(state.armedNoteId) });
  }
}
