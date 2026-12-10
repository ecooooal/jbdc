import { stampedEvent } from "../lib/edit-design-reducer";
import type { DesignPatch } from "../lib/records";
import { DESIGN, DESIGN_ID, LATER, NOW, visit } from "./edit-design-fixtures";

/** The accepted subset a review sheet hands the visit: a name-resolved choice id beside text. */
const PATCH: DesignPatch = {
  silhouette: "A-line",
  neckline: "V neck",
  collectionId: "collection-ss24",
};

const STORED_AFTER = { ...DESIGN, ...PATCH };

describe("applying a review sheet to the visit", () => {
  test("the fact is stamped with the visit's clock like every timed gesture", () => {
    expect(stampedEvent({ type: "review-applied", patch: PATCH }, NOW)).toEqual({
      type: "review-applied",
      patch: PATCH,
      now: NOW,
    });
  });

  test("one fact updates the drafts and declares one write carrying the whole subset", () => {
    const tester = visit();

    tester.send({ type: "review-applied", patch: PATCH, now: NOW });

    expect(tester.getState().draft).toMatchObject(PATCH);
    // Stored state stays honest until the write reports back.
    expect(tester.getState().stored).toEqual(DESIGN);
    expect(tester.getEffects()).toEqual([
      {
        type: "write-design",
        designId: DESIGN_ID,
        changes: { fields: PATCH },
        now: NOW,
      },
    ]);
  });

  test("the write's outcome folds into stored and draft state", () => {
    const tester = visit();
    tester.send({ type: "review-applied", patch: PATCH, now: NOW });

    tester.send({ type: "drafts-written", design: STORED_AFTER, patch: PATCH });
    tester.send({ type: "write-settled", designId: DESIGN_ID, stored: true });

    expect(tester.getState().stored).toEqual(STORED_AFTER);
    expect(tester.getState().draft).toMatchObject(PATCH);
    expect(tester.getEffects()).toEqual([
      {
        type: "write-design",
        designId: DESIGN_ID,
        changes: { fields: PATCH },
        now: NOW,
      },
    ]);
  });

  test("an empty subset writes nothing", () => {
    const tester = visit();
    const before = tester.getState();

    tester.send({ type: "review-applied", patch: {}, now: NOW });

    expect(tester.getState()).toBe(before);
    expect(tester.getEffects()).toEqual([]);
  });

  test("a refused name restores only that field and clears nothing else", () => {
    const tester = visit();
    tester.send({
      type: "review-applied",
      patch: { name: "   ", silhouette: "A-line" },
      now: NOW,
    });

    tester.send({ type: "field-refused", field: "name", message: "A design needs a name." });

    expect(tester.getState().draft.name).toBe(DESIGN.name);
    expect(tester.getState().draft.silhouette).toBe("A-line");
    expect(tester.getState().error).toEqual({ field: "name", message: "A design needs a name." });
  });

  test("the visit closes as one Event recording the applied subset as an edit", () => {
    const tester = visit();
    tester.send({ type: "review-applied", patch: PATCH, now: NOW });
    tester.send({ type: "drafts-written", design: STORED_AFTER, patch: PATCH });
    tester.send({ type: "write-settled", designId: DESIGN_ID, stored: true });

    tester.send({ type: "visit-closed", now: LATER });

    expect(tester.getEffects().slice(-1)).toEqual([
      {
        type: "record-visit",
        designId: DESIGN_ID,
        before: DESIGN,
        after: STORED_AFTER,
        materialUses: { before: [], after: [] },
        now: LATER,
      },
    ]);
  });

  test("a hand correction after applying folds into the same one Event", () => {
    const tester = visit();
    tester.send({ type: "review-applied", patch: PATCH, now: NOW });
    tester.send({ type: "drafts-written", design: STORED_AFTER, patch: PATCH });
    tester.send({ type: "write-settled", designId: DESIGN_ID, stored: true });

    tester.send({ type: "text-changed", field: "silhouette", value: "A-line, lined" });
    tester.send({ type: "visit-closed", now: LATER });

    // The close writes the correction first; the Event waits for its answer.
    expect(tester.getEffects().slice(-1)).toEqual([
      {
        type: "write-design",
        designId: DESIGN_ID,
        changes: { fields: { silhouette: "A-line, lined" } },
        now: LATER,
      },
    ]);

    const corrected = { ...STORED_AFTER, silhouette: "A-line, lined" };
    tester.send({
      type: "drafts-written",
      design: corrected,
      patch: { silhouette: "A-line, lined" },
    });
    tester.send({ type: "write-settled", designId: DESIGN_ID, stored: true });

    // The whole visit's work: the apply write, the correction write, and the
    // one Event that folds both — no second Event, no substituted effect.
    expect(tester.getEffects()).toEqual([
      { type: "write-design", designId: DESIGN_ID, changes: { fields: PATCH }, now: NOW },
      {
        type: "write-design",
        designId: DESIGN_ID,
        changes: { fields: { silhouette: "A-line, lined" } },
        now: LATER,
      },
      {
        type: "record-visit",
        designId: DESIGN_ID,
        before: DESIGN,
        after: corrected,
        materialUses: { before: [], after: [] },
        now: LATER,
      },
    ]);
  });
});
