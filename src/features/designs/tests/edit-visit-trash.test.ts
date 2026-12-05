import { createReducerTester } from "@/shared/testing/reducer-tester";
import { createInitialEditDesignState, editDesignReducer } from "../lib/edit-design-reducer";
import { DESIGN, DESIGN_ID, LATER, NOW, visit } from "./edit-design-fixtures";

const FLUSH = {
  type: "write-design",
  designId: DESIGN_ID,
  changes: { fields: { name: "Wool coat" } },
  now: NOW,
} as const;

const TRASH = { type: "trash-design", designId: DESIGN_ID, now: NOW } as const;

const FAILED_MESSAGE = "This design could not be removed.";

describe("moving the visit's Design to Trash", () => {
  test("a press asks the question and writes nothing", () => {
    const tester = visit();

    tester.send({ type: "trash-pressed" });

    expect(tester.getEffects()).toEqual([]);
    expect(tester.getState()).toMatchObject({ confirmingTrash: true, trashing: null });
  });

  test("keeping the Design closes the question and writes nothing", () => {
    const tester = visit();

    tester.send({ type: "trash-pressed" });
    tester.send({ type: "trash-dismissed" });

    expect(tester.getEffects()).toEqual([]);
    expect(tester.getState()).toMatchObject({ confirmingTrash: false, trashing: null });
  });

  test("the confirm flushes its draft, then writes the trash, then dismisses to the Library", () => {
    const tester = visit();

    tester.send({ type: "text-changed", field: "name", value: "Wool coat" });
    tester.send({ type: "trash-pressed" });
    tester.send({ type: "trash-confirmed", now: NOW });

    // The confirm writes what the visit still owes before it touches the row.
    expect(tester.getEffects()).toEqual([FLUSH]);
    expect(tester.getState()).toMatchObject({
      confirmingTrash: false,
      trashing: { at: NOW },
    });

    tester.send({
      type: "drafts-written",
      design: { ...DESIGN, name: "Wool coat" },
      patch: { name: "Wool coat" },
    });
    tester.send({ type: "write-settled", designId: DESIGN_ID, stored: true });

    expect(tester.getEffects()).toEqual([FLUSH, TRASH]);

    tester.send({ type: "design-trashed", designId: DESIGN_ID });

    expect(tester.getEffects()).toEqual([FLUSH, TRASH, { type: "dismiss-to-library" }]);
    expect(tester.getState().trashing).toBeNull();
    expect(tester.getState().trashError).toBeNull();
  });

  test("a refused flush writes no trash and keeps the refusal on screen", () => {
    const tester = visit();

    tester.send({ type: "text-changed", field: "name", value: "Wool coat" });
    tester.send({ type: "trash-pressed" });
    tester.send({ type: "trash-confirmed", now: NOW });
    tester.send({ type: "field-refused", field: "name", message: "A design needs a name." });
    tester.send({ type: "write-settled", designId: DESIGN_ID, stored: false });

    expect(tester.getEffects()).toEqual([FLUSH]);
    expect(tester.getState()).toMatchObject({
      trashing: null,
      trashError: null,
      error: { field: "name" },
    });
  });

  test("a flush that found no Design row writes no trash and says so", () => {
    const tester = visit();

    tester.send({ type: "text-changed", field: "name", value: "Wool coat" });
    tester.send({ type: "trash-pressed" });
    tester.send({ type: "trash-confirmed", now: NOW });
    tester.send({ type: "design-missing", designId: DESIGN_ID });

    expect(tester.getEffects()).toEqual([FLUSH]);
    expect(tester.getState()).toMatchObject({
      trashing: null,
      trashError: FAILED_MESSAGE,
    });
  });

  test("a confirm with nothing unwritten writes the trash at once", () => {
    const tester = visit();

    tester.send({ type: "trash-pressed" });
    tester.send({ type: "trash-confirmed", now: NOW });

    expect(tester.getEffects()).toEqual([TRASH]);
    expect(tester.getState().trashing).toEqual({ at: NOW });
  });

  test("a trash write that found no row stays on Edit and says the Design could not be removed", () => {
    const tester = visit();

    tester.send({ type: "trash-pressed" });
    tester.send({ type: "trash-confirmed", now: NOW });
    tester.send({ type: "trash-failed", designId: DESIGN_ID });

    expect(tester.getEffects()).toEqual([TRASH]);
    expect(tester.getState()).toMatchObject({
      trashing: null,
      trashError: FAILED_MESSAGE,
    });
  });

  test("a late trash answer for another Design is ignored", () => {
    const tester = visit();

    tester.send({ type: "trash-pressed" });
    tester.send({ type: "trash-confirmed", now: NOW });
    tester.send({ type: "design-trashed", designId: "design-wool-coat" });

    expect(tester.getEffects()).toEqual([TRASH]);
    expect(tester.getState().trashing).toEqual({ at: NOW });
  });

  test("a second press while the question is open declares nothing more", () => {
    const tester = visit();

    tester.send({ type: "trash-pressed" });
    tester.send({ type: "trash-pressed" });

    expect(tester.getEffects()).toEqual([]);
    expect(tester.getState().confirmingTrash).toBe(true);
  });

  test("a second confirm while the first is unanswered declares nothing more", () => {
    const tester = visit();

    tester.send({ type: "trash-pressed" });
    tester.send({ type: "trash-confirmed", now: NOW });
    tester.send({ type: "trash-confirmed", now: LATER });

    expect(tester.getEffects()).toEqual([TRASH]);
  });

  test("a press before the read lands asks nothing", () => {
    const tester = createReducerTester(editDesignReducer, createInitialEditDesignState(DESIGN_ID));

    tester.send({ type: "trash-pressed" });

    expect(tester.getEffects()).toEqual([]);
    expect(tester.getState()).toMatchObject({ confirmingTrash: false, trashing: null });
  });

  test("a press after the visit closed asks nothing", () => {
    const tester = visit();

    tester.send({ type: "visit-closed", now: NOW });
    tester.send({ type: "trash-pressed" });

    // The close already sealed the visit; a press after it asks no question.
    expect(tester.getEffects()).toEqual([
      {
        type: "record-visit",
        designId: DESIGN_ID,
        before: DESIGN,
        after: DESIGN,
        materialUses: { before: [], after: [] },
        now: NOW,
      },
    ]);
    expect(tester.getState().confirmingTrash).toBe(false);
  });
});
