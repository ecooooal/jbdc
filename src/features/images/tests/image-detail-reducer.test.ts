import { createReducerTester } from "@/shared/testing/reducer-tester";
import type { Image } from "../lib/images";
import {
  createInitialImageDetailState,
  removeImageOutcome,
  imageDetailReducer,
  type ImageDetailEvent,
} from "../lib/image-detail-reducer";

/** The Design every image detail fixture belongs to. */
const DESIGN_ID = "design-silk-slip";

/** The Image the visit opens on, as the live read hands it over. */
const IMAGE: Image = {
  id: "image-1",
  designId: DESIGN_ID,
  contentHash: "hash-1",
  extension: "jpg",
  kind: "sketch",
  createdAt: 1000,
};

/** Drives the image detail reducer with the sequence of events and answers what settled. */
function imageDetail(...events: ImageDetailEvent[]) {
  const tester = createReducerTester(imageDetailReducer, createInitialImageDetailState(DESIGN_ID));

  for (const event of events) tester.send(event);

  return tester;
}

/** An image detail the owner has opened on one image. */
function opened(image: Image = IMAGE) {
  return imageDetail({ type: "image-opened", image });
}

describe("opening the image detail", () => {
  test("opens on the image the owner tapped, with nothing asked", () => {
    const tester = opened();

    expect(tester.getState()).toEqual({
      designId: DESIGN_ID,
      opened: IMAGE,
      confirmingRemoval: false,
      removeFailed: false,
      armedNoteId: null,
    });
    expect(tester.getEffects()).toEqual([]);
  });

  test("closing returns to no image and drops a pending question", () => {
    const tester = opened();

    tester.send({ type: "remove-pressed" });
    tester.send({ type: "detail-closed", image: IMAGE, now: 2000 });

    expect(tester.getState()).toEqual(createInitialImageDetailState(DESIGN_ID));
    expect(tester.getEffects()).toEqual([]);
  });
});

describe("the notes' two-step delete", () => {
  test("the first press arms the note and declares nothing", () => {
    const tester = opened();

    tester.send({ type: "image-note-delete-pressed", noteId: "note-1" });

    expect(tester.getState()).toEqual({
      designId: DESIGN_ID,
      opened: IMAGE,
      confirmingRemoval: false,
      removeFailed: false,
      armedNoteId: "note-1",
    });
    expect(tester.getEffects()).toEqual([]);
  });

  test("the second press on the armed note declares one removal", () => {
    const tester = opened();

    tester.send({ type: "image-note-delete-pressed", noteId: "note-1" });
    tester.send({ type: "image-note-delete-pressed", noteId: "note-1" });

    expect(tester.getState()).toEqual({
      designId: DESIGN_ID,
      opened: IMAGE,
      confirmingRemoval: false,
      removeFailed: false,
      armedNoteId: null,
    });
    expect(tester.getEffects()).toEqual([
      {
        type: "remove-image-note",
        designId: DESIGN_ID,
        change: { kind: "remove-note", noteId: "note-1" },
      },
    ]);
  });

  test("closing the image detail leaves nothing armed", () => {
    const tester = opened();

    tester.send({ type: "image-note-delete-pressed", noteId: "note-1" });
    tester.send({ type: "detail-closed", image: IMAGE, now: 2000 });

    expect(tester.getState()).toEqual(createInitialImageDetailState(DESIGN_ID));
    expect(tester.getEffects()).toEqual([]);
  });
});

describe("reclassifying in the image detail", () => {
  test("a kind press writes the kind at once and the image detail stays open on the image", () => {
    const tester = opened();

    tester.send({ type: "kind-pressed", kind: "final" });

    expect(tester.getState()).toEqual({
      designId: DESIGN_ID,
      opened: IMAGE,
      confirmingRemoval: false,
      removeFailed: false,
      armedNoteId: null,
    });
    expect(tester.getEffects()).toEqual([
      { type: "reclassify-image", designId: DESIGN_ID, imageId: "image-1", to: "final" },
    ]);
  });

  test("a closed image detail reclassifies nothing", () => {
    const tester = imageDetail({ type: "kind-pressed", kind: "sketch" });

    // The image detail still knows its Design while it is closed, so a later open
    // names the same one without the hook reading anything.
    expect(tester.getState()).toEqual(createInitialImageDetailState(DESIGN_ID));
    expect(tester.getEffects()).toEqual([]);
  });
});

describe("closing the visit", () => {
  test("two presses then a close declare one net record naming the before and after", () => {
    const tester = opened();

    tester.send({ type: "kind-pressed", kind: "final" });
    tester.send({ type: "kind-pressed", kind: "prototype" });
    tester.send({ type: "detail-closed", image: { ...IMAGE, kind: "prototype" }, now: 5000 });

    expect(tester.getState()).toEqual(createInitialImageDetailState(DESIGN_ID));
    expect(tester.getEffects()).toEqual([
      { type: "reclassify-image", designId: DESIGN_ID, imageId: "image-1", to: "final" },
      { type: "reclassify-image", designId: DESIGN_ID, imageId: "image-1", to: "prototype" },
      {
        type: "record-image-reclassification",
        designId: DESIGN_ID,
        before: IMAGE,
        after: { ...IMAGE, kind: "prototype" },
        now: 5000,
      },
    ]);
  });

  test("a close on the opening kind declares no record", () => {
    const tester = opened();

    tester.send({ type: "detail-closed", image: IMAGE, now: 5000 });

    expect(tester.getState()).toEqual(createInitialImageDetailState(DESIGN_ID));
    expect(tester.getEffects()).toEqual([]);
  });

  test("a close that nets back to the opening kind declares no record", () => {
    const tester = opened();

    tester.send({ type: "kind-pressed", kind: "final" });
    tester.send({ type: "kind-pressed", kind: "sketch" });
    // Each press writes at once; the close declares nothing because the net
    // kind is the opening kind, not because no press was made.
    const written = tester.getEffects();
    tester.send({ type: "detail-closed", image: IMAGE, now: 5000 });

    expect(tester.getState()).toEqual(createInitialImageDetailState(DESIGN_ID));
    expect(tester.getEffects().slice(written.length)).toEqual([]);
  });

  test("a stored removal closes the visit, so the later close records no reclassification", () => {
    const tester = opened();

    tester.send({ type: "kind-pressed", kind: "final" });
    tester.send({ type: "remove-pressed" });
    tester.send({ type: "remove-confirmed" });
    tester.send({ type: "remove-stored", imageId: "image-1" });
    tester.send({ type: "detail-closed", image: { ...IMAGE, kind: "final" }, now: 5000 });

    expect(tester.getState()).toEqual(createInitialImageDetailState(DESIGN_ID));
    expect(tester.getEffects()).toEqual([
      { type: "reclassify-image", designId: DESIGN_ID, imageId: "image-1", to: "final" },
      { type: "remove-image", designId: DESIGN_ID, imageId: "image-1" },
    ]);
  });

  test("a failed removal leaves the visit open and its net record lands at the close", () => {
    const tester = opened();

    tester.send({ type: "kind-pressed", kind: "final" });
    tester.send({ type: "remove-pressed" });
    tester.send({ type: "remove-confirmed" });
    tester.send({ type: "remove-failed", imageId: "image-1" });
    tester.send({ type: "detail-closed", image: { ...IMAGE, kind: "final" }, now: 5000 });

    expect(tester.getState()).toEqual(createInitialImageDetailState(DESIGN_ID));
    expect(tester.getEffects()).toEqual([
      { type: "reclassify-image", designId: DESIGN_ID, imageId: "image-1", to: "final" },
      { type: "remove-image", designId: DESIGN_ID, imageId: "image-1" },
      {
        type: "record-image-reclassification",
        designId: DESIGN_ID,
        before: IMAGE,
        after: { ...IMAGE, kind: "final" },
        now: 5000,
      },
    ]);
  });

  test("a close naming another image records nothing", () => {
    const tester = opened();

    tester.send({ type: "kind-pressed", kind: "final" });
    tester.send({
      type: "detail-closed",
      image: { ...IMAGE, id: "image-2", kind: "final" },
      now: 5000,
    });

    expect(tester.getState()).toEqual(createInitialImageDetailState(DESIGN_ID));
    expect(tester.getEffects()).toEqual([
      { type: "reclassify-image", designId: DESIGN_ID, imageId: "image-1", to: "final" },
    ]);
  });
});

describe("removing an image", () => {
  test("Remove asks before it deletes", () => {
    const tester = opened();

    tester.send({ type: "remove-pressed" });

    expect(tester.getState()).toEqual({
      designId: DESIGN_ID,
      opened: IMAGE,
      confirmingRemoval: true,
      removeFailed: false,
      armedNoteId: null,
    });
    expect(tester.getEffects()).toEqual([]);
  });

  test("answering the question declares the removal and keeps the image until it answers", () => {
    const tester = opened();

    tester.send({ type: "remove-pressed" });
    tester.send({ type: "remove-confirmed" });

    expect(tester.getState()).toEqual({
      designId: DESIGN_ID,
      opened: IMAGE,
      confirmingRemoval: false,
      removeFailed: false,
      armedNoteId: null,
    });
    expect(tester.getEffects()).toEqual([
      { type: "remove-image", designId: DESIGN_ID, imageId: "image-1" },
    ]);
  });

  test("a stored removal closes the image detail", () => {
    const tester = opened();

    tester.send({ type: "remove-pressed" });
    tester.send({ type: "remove-confirmed" });
    tester.send({ type: "remove-stored", imageId: "image-1" });

    expect(tester.getState()).toEqual(createInitialImageDetailState(DESIGN_ID));
    expect(tester.getEffects()).toEqual([
      { type: "remove-image", designId: DESIGN_ID, imageId: "image-1" },
    ]);
  });

  test("a failed removal keeps the image open and says it did not land", () => {
    const tester = opened();

    tester.send({ type: "remove-pressed" });
    tester.send({ type: "remove-confirmed" });
    tester.send({ type: "remove-failed", imageId: "image-1" });

    expect(tester.getState()).toEqual({
      designId: DESIGN_ID,
      opened: IMAGE,
      confirmingRemoval: false,
      removeFailed: true,
      armedNoteId: null,
    });
    expect(tester.getEffects()).toEqual([
      { type: "remove-image", designId: DESIGN_ID, imageId: "image-1" },
    ]);
  });

  test("pressing Remove again clears the last failure", () => {
    const tester = opened();

    tester.send({ type: "remove-pressed" });
    tester.send({ type: "remove-confirmed" });
    tester.send({ type: "remove-failed", imageId: "image-1" });
    tester.send({ type: "remove-pressed" });

    expect(tester.getState()).toEqual({
      designId: DESIGN_ID,
      opened: IMAGE,
      confirmingRemoval: true,
      removeFailed: false,
      armedNoteId: null,
    });
  });

  test("a failure for another image is ignored", () => {
    const tester = opened();

    tester.send({ type: "remove-pressed" });
    tester.send({ type: "remove-confirmed" });
    tester.send({ type: "remove-failed", imageId: "image-2" });

    expect(tester.getState()).toEqual({
      designId: DESIGN_ID,
      opened: IMAGE,
      confirmingRemoval: false,
      removeFailed: false,
      armedNoteId: null,
    });
  });

  test("a confirm without the question deletes nothing", () => {
    const tester = opened();

    tester.send({ type: "remove-confirmed" });

    expect(tester.getState()).toEqual({
      designId: DESIGN_ID,
      opened: IMAGE,
      confirmingRemoval: false,
      removeFailed: false,
      armedNoteId: null,
    });
    expect(tester.getEffects()).toEqual([]);
  });

  test("a second confirm deletes nothing", () => {
    const tester = opened();

    tester.send({ type: "remove-pressed" });
    tester.send({ type: "remove-confirmed" });
    tester.send({ type: "remove-confirmed" });

    expect(tester.getEffects()).toEqual([
      { type: "remove-image", designId: DESIGN_ID, imageId: "image-1" },
    ]);
  });

  test("cancelling keeps the image and drops the question", () => {
    const tester = opened();

    tester.send({ type: "remove-pressed" });
    tester.send({ type: "remove-cancelled" });

    expect(tester.getState()).toEqual({
      designId: DESIGN_ID,
      opened: IMAGE,
      confirmingRemoval: false,
      removeFailed: false,
      armedNoteId: null,
    });
    expect(tester.getEffects()).toEqual([]);
  });
});

describe("a removal's ending", () => {
  test("a stored removal closes the image detail", () => {
    expect(removeImageOutcome("image-1", { kind: "stored", images: [], event: null })).toEqual([
      { type: "remove-stored", imageId: "image-1" },
    ]);
  });

  test.each([
    { ending: { kind: "store-failed" }, name: "store-failed" },
    { ending: { kind: "design-missing" }, name: "design-missing" },
    { ending: { kind: "image-missing", imageId: "image-1" }, name: "image-missing" },
  ] as const)("a $name removal keeps the image and says so", ({ ending }) => {
    expect(removeImageOutcome("image-1", ending)).toEqual([
      { type: "remove-failed", imageId: "image-1" },
    ]);
  });
});
