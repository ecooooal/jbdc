import { createReducerTester } from "@/shared/testing/reducer-tester";
import { createInitialEditDesignState, editDesignReducer } from "../lib/edit-design-reducer";
import { DESIGN_ID, LATER, NOW, WOOL_USE, visit, visitWithUse } from "./edit-design-fixtures";

describe("the visit settles its writes before it records", () => {
  test("leaving the app writes the drafts but records nothing", () => {
    const tester = visit();

    tester.send({ type: "text-changed", field: "name", value: "Wool coat" });
    tester.send({ type: "app-backgrounded", now: NOW });

    expect(tester.getEffects()).toEqual([
      {
        type: "write-design",
        designId: DESIGN_ID,
        changes: { fields: { name: "Wool coat" } },
        now: NOW,
      },
    ]);
  });
  test("a close whose name write found no row settles without recording", () => {
    const tester = visit();

    tester.send({ type: "text-changed", field: "name", value: "Wool coat" });
    tester.send({ type: "visit-closed", now: NOW });

    expect(tester.getEffects()).toEqual([
      {
        type: "write-design",
        designId: DESIGN_ID,
        changes: { fields: { name: "Wool coat" } },
        now: NOW,
      },
    ]);
    expect(tester.getState().closing).toEqual({ at: NOW, writesOwed: 1 });

    tester.send({ type: "design-missing", designId: DESIGN_ID });

    // The row is gone: nothing the close still owes can be stored, so it stops
    // waiting and records no Event.
    expect(tester.getEffects()).toEqual([
      {
        type: "write-design",
        designId: DESIGN_ID,
        changes: { fields: { name: "Wool coat" } },
        now: NOW,
      },
    ]);
    expect(tester.getState()).toMatchObject({
      closing: { at: NOW, writesOwed: 0 },
      error: null,
    });
  });

  test("a close whose Material use write found no row settles without recording", () => {
    const tester = visitWithUse();

    tester.send({ type: "material-use-editor-opened", materialUse: WOOL_USE, now: NOW });
    tester.send({
      type: "material-use-panel-fact",
      fact: { type: "colour-changed", colour: "Black" },
      now: NOW,
    });
    tester.send({ type: "visit-closed", now: LATER });

    expect(tester.getEffects()).toEqual([
      {
        type: "write-design",
        designId: DESIGN_ID,
        changes: { uses: [{ kind: "correct", useId: WOOL_USE.id, patch: { colour: "Black" } }] },
        now: LATER,
      },
    ]);
    expect(tester.getState().closing).toEqual({ at: LATER, writesOwed: 1 });

    tester.send({ type: "design-missing", designId: DESIGN_ID });

    expect(tester.getEffects()).toEqual([
      {
        type: "write-design",
        designId: DESIGN_ID,
        changes: { uses: [{ kind: "correct", useId: WOOL_USE.id, patch: { colour: "Black" } }] },
        now: LATER,
      },
    ]);
    expect(tester.getState().closing).toEqual({ at: LATER, writesOwed: 0 });
  });

  test("a write that found no row outside a close changes nothing", () => {
    const tester = visit();

    tester.send({ type: "text-changed", field: "name", value: "Wool coat" });
    tester.send({ type: "app-backgrounded", now: NOW });
    const flushed = tester.getState();

    tester.send({ type: "design-missing", designId: DESIGN_ID });

    expect(tester.getEffects()).toEqual([
      {
        type: "write-design",
        designId: DESIGN_ID,
        changes: { fields: { name: "Wool coat" } },
        now: NOW,
      },
    ]);
    expect(tester.getState()).toEqual(flushed);
    expect(tester.getState().closing).toBeNull();
  });

  test("a design-missing outcome for another design leaves the visit waiting", () => {
    const tester = visit();

    tester.send({ type: "text-changed", field: "name", value: "Wool coat" });
    tester.send({ type: "visit-closed", now: NOW });
    const closed = tester.getState();

    // A late answer for a surface that has moved on is not this visit's.
    tester.send({ type: "design-missing", designId: "design-wool-coat" });

    expect(tester.getState()).toEqual(closed);
    expect(tester.getState().closing).toEqual({ at: NOW, writesOwed: 1 });
    expect(tester.getEffects()).toEqual([
      {
        type: "write-design",
        designId: DESIGN_ID,
        changes: { fields: { name: "Wool coat" } },
        now: NOW,
      },
    ]);
  });

  test("a close before the read lands declares nothing", () => {
    const tester = createReducerTester(editDesignReducer, createInitialEditDesignState(DESIGN_ID));

    tester.send({ type: "visit-closed", now: NOW });

    expect(tester.getEffects()).toEqual([]);
  });

  test("a background before the read lands declares nothing", () => {
    const tester = createReducerTester(editDesignReducer, createInitialEditDesignState(DESIGN_ID));

    tester.send({ type: "app-backgrounded", now: NOW });

    expect(tester.getEffects()).toEqual([]);
  });
});
