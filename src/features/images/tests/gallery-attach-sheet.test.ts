import { createInitialGalleryState, type GalleryState } from "../lib/gallery-reducer";
import { DESIGN_ID, journey, send, stage } from "./gallery-reducer-fixtures";

/** A gallery opened on the Cover, the way the rail is when a plus card is pressed. */
function opened(): GalleryState {
  return send(createInitialGalleryState(DESIGN_ID), {
    type: "images-read",
    stages: journey(),
    cover: "f2",
  }).state;
}

describe("the source sheet", () => {
  test("the plus card opens it on the stage the card sits on", () => {
    expect(send(opened(), { type: "attach-pressed", kind: "sketch" })).toEqual({
      state: { ...opened(), attachSheet: { kind: "sketch" } },
      effects: [],
    });
  });

  test("a row declares one pick for the sheet's stage, even after a read moves the gallery", () => {
    const onSketch = send(opened(), {
      type: "stage-pressed",
      kind: "sketch",
      stages: journey(),
    }).state;
    const asking = send(onSketch, { type: "attach-pressed", kind: "sketch" }).state;

    // A read arriving while the sheet is up drops the selected Sketch image and
    // falls back to the Cover's stage; the sheet keeps the stage it opened on.
    const moved = send(asking, {
      type: "images-read",
      stages: [
        stage("inspiration", "i1", "i2"),
        stage("sketch", "s2"),
        stage("prototype"),
        stage("final", "f1", "f2"),
      ],
      cover: "f2",
    }).state;

    expect(moved.kind).toBe("final");
    expect(send(moved, { type: "attach-source-pressed", source: "library" })).toEqual({
      state: { ...moved, attachSheet: null },
      effects: [{ type: "attach-images", designId: DESIGN_ID, kind: "sketch", source: "library" }],
    });
  });

  test("each row names its own source", () => {
    const asking = send(opened(), { type: "attach-pressed", kind: "final" }).state;

    expect(send(asking, { type: "attach-source-pressed", source: "camera" }).effects).toEqual([
      { type: "attach-images", designId: DESIGN_ID, kind: "final", source: "camera" },
    ]);
  });

  test("closing the sheet declares nothing", () => {
    const asking = send(opened(), { type: "attach-pressed", kind: "sketch" }).state;

    expect(send(asking, { type: "attach-sheet-closed" })).toEqual({
      state: { ...asking, attachSheet: null },
      effects: [],
    });
  });

  test("a source row with no sheet open says nothing", () => {
    const closed = opened();

    expect(send(closed, { type: "attach-source-pressed", source: "camera" })).toEqual({
      state: closed,
      effects: [],
    });
  });
});
