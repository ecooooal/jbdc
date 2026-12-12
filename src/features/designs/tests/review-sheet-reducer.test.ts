import { createReducerTester } from "@/shared/testing/reducer-tester";
import {
  createInitialReviewSheetState,
  reviewSheetAcceptedPatch,
  reviewSheetCanApply,
  reviewSheetHasNothingToAdd,
  reviewSheetOffersApply,
  reviewSheetSections,
  reviewSheetStage,
  reviewSheetReducer,
} from "../lib/review-sheet-reducer";
import { CHOICES, CURRENT } from "./review-sheet-fixtures";

function sheet() {
  return createReducerTester(reviewSheetReducer, createInitialReviewSheetState());
}

function opened(transcript = "") {
  const tester = sheet();
  tester.send({
    type: "sheet-opened",
    generation: 7,
    transcript,
    current: CURRENT,
    choices: CHOICES,
  });
  return tester;
}

describe("the review sheet reducer", () => {
  test("starts closed and opens Transcribing", () => {
    const tester = sheet();
    expect(tester.getState().phase).toBe("closed");
    expect(reviewSheetStage(tester.getState())).toBeNull();

    tester.send({
      type: "sheet-opened",
      generation: 7,
      transcript: "",
      current: CURRENT,
      choices: CHOICES,
    });

    expect(tester.getState().phase).toBe("transcribing");
    expect(reviewSheetStage(tester.getState())).toBe("Transcribing…");
    expect(reviewSheetCanApply(tester.getState())).toBe(false);
  });

  test("rule rows land first, the stage reads Sorting into fields, and Apply stays disabled while pending", () => {
    const tester = opened("a coat");
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: { categoryId: "Coat" },
      complete: false,
    });

    const state = tester.getState();
    expect(state.phase).toBe("review");
    expect(reviewSheetStage(state)).toBe("Sorting into fields");
    expect(reviewSheetOffersApply(state)).toBe(true);
    expect(reviewSheetCanApply(state)).toBe(false);
    expect(state.rows).toHaveLength(1);

    // The apply press while pending declares no work and changes nothing.
    tester.send({ type: "apply-pressed" });
    expect(tester.getEffects()).toEqual([]);
    expect(tester.getState()).toBe(state);
  });

  test("LLM rows append under their section and the stage settles at Review", () => {
    const tester = opened("a coat");
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: { categoryId: "Coat" },
      complete: false,
    });
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: { silhouette: "Wide lapel", neckline: "V neck" },
      complete: true,
    });

    const state = tester.getState();
    expect(reviewSheetStage(state)).toBe("Review");
    expect(reviewSheetCanApply(state)).toBe(true);
    expect(reviewSheetSections(state).map((section) => section.section)).toEqual([
      "identity",
      "specification",
    ]);
    expect(
      reviewSheetSections(state)
        .find((section) => section.section === "specification")
        ?.rows.map((row) => row.field),
    ).toEqual(["silhouette", "neckline"]);
  });

  test("only the fields the candidates touch appear, in declaration order grouped by section", () => {
    const tester = opened("words");
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: {
        palette: "Ivory",
        silhouette: "A-line",
        description: "Bias cut, lined",
        categoryId: "Coat",
      },
      complete: true,
    });

    const sections = reviewSheetSections(tester.getState());
    expect(sections.map((section) => [section.section, section.label])).toEqual([
      ["identity", "Identity"],
      ["specification", "Specification"],
      ["creativeDirection", "Creative direction"],
    ]);
    expect(sections.flatMap((section) => section.rows.map((row) => row.field))).toEqual([
      "description",
      "categoryId",
      "silhouette",
      "palette",
    ]);
    // Identity rows come from the form's vocabulary.
    expect(sections[0]?.rows.map((row) => row.label)).toEqual(["Description", "Category"]);
  });

  test("a row is pre-checked only when its field was empty", () => {
    const tester = opened("words");
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: { silhouette: "A-line", neckline: "V neck", description: "Lined" },
      complete: true,
    });

    const byField = new Map(tester.getState().rows.map((row) => [row.field, row]));
    // CURRENT.silhouette is null (empty): checked.
    expect(byField.get("silhouette")?.checked).toBe(true);
    // CURRENT.neckline already holds "Square neck": never pre-checked.
    expect(byField.get("neckline")?.checked).toBe(false);
  });

  test("the one non-nullable field's row never starts checked", () => {
    const tester = opened("words");
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: { name: "Wool coat" },
      complete: true,
    });

    expect(tester.getState().rows).toEqual([
      expect.objectContaining({
        field: "name",
        checked: false,
        from: "Silk slip dress",
        to: "Wool coat",
      }),
    ]);
  });

  test("choice rows render resolved names, never ids, and carry the id as the value", () => {
    const tester = opened("a coat");
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: { categoryId: "Coat", collectionId: "SS24" },
      complete: true,
    });

    const byField = new Map(tester.getState().rows.map((row) => [row.field, row]));
    expect(byField.get("categoryId")).toMatchObject({
      from: "Dress",
      to: "Coat",
      value: "category-coat",
      checked: false,
    });
    expect(byField.get("collectionId")).toMatchObject({
      from: null,
      to: "SS24",
      value: "collection-ss24",
      checked: true,
    });
    expect(reviewSheetAcceptedPatch(tester.getState())).toEqual({
      collectionId: "collection-ss24",
    });
  });

  test("a matched year-bearing Collection's row shows the taxonomy label, not the spoken name", () => {
    const tester = opened("a coat from spring");
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: { collectionId: "Spring" },
      complete: true,
    });

    const [row] = tester.getState().rows;
    expect(row).toMatchObject({
      field: "collectionId",
      from: null,
      to: "Spring (2027)",
      value: "collection-spring",
      checked: true,
      unreadable: false,
    });
    expect(reviewSheetAcceptedPatch(tester.getState())).toEqual({
      collectionId: "collection-spring",
    });
  });

  test("a stored choice id that no longer resolves reads could not read and carries no checkbox", () => {
    const tester = sheet();
    tester.send({
      type: "sheet-opened",
      generation: 3,
      transcript: "words",
      current: { ...CURRENT, categoryId: "category-gone" },
      choices: CHOICES,
    });
    tester.send({
      type: "rows-arrived",
      generation: 3,
      candidates: { categoryId: "Coat" },
      complete: true,
    });

    const [row] = tester.getState().rows;
    expect(row).toMatchObject({
      field: "categoryId",
      unreadable: true,
      checked: false,
      value: null,
    });

    tester.send({ type: "row-toggled", field: "categoryId" });
    expect(tester.getState().rows[0]?.checked).toBe(false);
    expect(reviewSheetCanApply(tester.getState())).toBe(false);
  });

  test("a validator-rejected value is an unreadable row with no checkbox", () => {
    const tester = opened("words");
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: {},
      rejected: [{ key: "silhouette", value: "s".repeat(121), reason: "too-long" }],
      complete: true,
    });

    const [row] = tester.getState().rows;
    expect(row).toMatchObject({
      field: "silhouette",
      unreadable: true,
      checked: false,
      to: null,
      value: null,
    });
    expect(reviewSheetAcceptedPatch(tester.getState())).toEqual({});
  });

  test("the per-field accept map toggles one row at a time", () => {
    const tester = opened("words");
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: { silhouette: "A-line", neckline: "V neck" },
      complete: true,
    });

    tester.send({ type: "row-toggled", field: "neckline" });
    expect(reviewSheetAcceptedPatch(tester.getState())).toEqual({
      silhouette: "A-line",
      neckline: "V neck",
    });

    tester.send({ type: "row-toggled", field: "silhouette" });
    expect(reviewSheetAcceptedPatch(tester.getState())).toEqual({ neckline: "V neck" });
  });

  test("the per-section bulk toggle checks and clears a section, but never Identity", () => {
    const tester = opened("words");
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: {
        description: "Lined",
        silhouette: "A-line",
        neckline: "V neck",
        palette: "Ivory",
      },
      complete: true,
    });

    const sections = reviewSheetSections(tester.getState());
    expect(sections.find((section) => section.section === "identity")?.toggleLabel).toBeNull();
    expect(sections.find((section) => section.section === "specification")?.toggleLabel).toBe(
      "All",
    );

    // Identity has no toggle: the fact is inert there.
    const before = tester.getState();
    tester.send({ type: "section-toggled", section: "identity" });
    expect(tester.getState()).toBe(before);

    tester.send({ type: "section-toggled", section: "specification" });
    // The Specification rows are all checked now, beside the empty Identity
    // and Creative direction rows that started checked.
    expect(reviewSheetAcceptedPatch(tester.getState())).toEqual({
      description: "Lined",
      silhouette: "A-line",
      neckline: "V neck",
      palette: "Ivory",
    });
    expect(
      reviewSheetSections(tester.getState()).find((section) => section.section === "specification")
        ?.toggleLabel,
    ).toBe("None");

    tester.send({ type: "section-toggled", section: "specification" });
    expect(reviewSheetAcceptedPatch(tester.getState())).toEqual({
      description: "Lined",
      palette: "Ivory",
    });
  });

  test("apply declares the accepted subset once and closes the sheet", () => {
    const tester = opened("words");
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: { silhouette: "A-line", neckline: "V neck" },
      complete: true,
    });
    tester.send({ type: "row-toggled", field: "neckline" });

    tester.send({ type: "apply-pressed" });

    expect(tester.getEffects()).toEqual([
      { type: "apply-candidates", patch: { silhouette: "A-line", neckline: "V neck" } },
    ]);
    expect(tester.getState().phase).toBe("closed");
    expect(tester.getState().rows).toEqual([]);
  });

  test("a dismissal makes a late result inert through the generation counter", () => {
    const tester = opened("a coat");
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: { categoryId: "Coat" },
      complete: false,
    });

    tester.send({ type: "dismiss-pressed" });
    const dismissed = tester.getState();
    expect(dismissed.phase).toBe("closed");
    expect(dismissed.generation).toBe(8);

    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: { silhouette: "A-line" },
      complete: true,
    });
    tester.send({ type: "transcript-arrived", generation: 7, transcript: "late words" });

    expect(tester.getState()).toBe(dismissed);
    // The dismissal happened while rows were pending, so it declares the
    // discard the bridge performs beside the pipeline's dismissal.
    expect(tester.getEffects()).toEqual([{ type: "discarded" }]);
  });

  test("a dismissal when nothing is pending declares no discard", () => {
    const tester = opened("words");
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: { silhouette: "A-line" },
      complete: true,
    });

    tester.send({ type: "dismiss-pressed" });

    expect(tester.getState().phase).toBe("closed");
    expect(tester.getEffects()).toEqual([]);
  });

  test("a result naming another generation is inert while the sheet is open", () => {
    const tester = opened("words");
    const before = tester.getState();

    tester.send({
      type: "rows-arrived",
      generation: 6,
      candidates: { silhouette: "A-line" },
      complete: true,
    });
    expect(tester.getState()).toBe(before);
  });

  test("a user toggle survives a later batch that restates the same field", () => {
    const tester = opened("a coat");
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: { categoryId: "Coat" },
      complete: false,
    });
    tester.send({ type: "row-toggled", field: "categoryId" });

    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: { categoryId: "Coat", silhouette: "A-line" },
      complete: true,
    });

    expect(tester.getState().rows.find((row) => row.field === "categoryId")?.checked).toBe(true);
  });

  test("an extraction failure keeps the rule rows and names the fields to enter by hand", () => {
    const tester = opened("a coat");
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: { categoryId: "Coat" },
      complete: false,
    });
    tester.send({
      type: "extraction-failed",
      generation: 7,
      manualFields: ["silhouette", "neckline", "sleeveType"],
    });

    const state = tester.getState();
    expect(state.pending).toBe(false);
    expect(state.manualFields).toEqual(["Silhouette", "Neckline", "Sleeve type"]);
    expect(reviewSheetStage(state)).toBe("Review");
    expect(state.rows.map((row) => row.field)).toEqual(["categoryId"]);
  });

  test("a speech failure is its own phase carrying the one sentence", () => {
    const tester = opened();
    tester.send({ type: "speech-failed", generation: 7, message: "The microphone stopped." });

    expect(tester.getState().phase).toBe("speech-error");
    expect(tester.getState().speechError).toBe("The microphone stopped.");
    expect(reviewSheetStage(tester.getState())).toBeNull();
  });

  test("a completed sheet with no rows has nothing to add and reaches no Review", () => {
    const tester = opened("quietly made");
    tester.send({ type: "rows-arrived", generation: 7, candidates: {}, complete: true });

    const state = tester.getState();
    expect(reviewSheetHasNothingToAdd(state)).toBe(true);
    expect(reviewSheetStage(state)).toBeNull();
    expect(reviewSheetOffersApply(state)).toBe(false);
    expect(reviewSheetCanApply(state)).toBe(false);
  });

  test("a pending sheet with no rows keeps Apply offered and disabled while the stage reads Sorting into fields", () => {
    const tester = opened("quietly made");
    tester.send({ type: "rows-arrived", generation: 7, candidates: {}, complete: false });

    const state = tester.getState();
    expect(state.phase).toBe("review");
    expect(state.pending).toBe(true);
    expect(state.rows).toEqual([]);
    expect(reviewSheetStage(state)).toBe("Sorting into fields");
    expect(reviewSheetOffersApply(state)).toBe(true);
    expect(reviewSheetCanApply(state)).toBe(false);
  });

  test("a degraded sheet with no rows reads as degraded alone", () => {
    const tester = opened("quietly made");
    tester.send({ type: "rows-arrived", generation: 7, candidates: {}, complete: true });
    tester.send({
      type: "extraction-failed",
      generation: 7,
      manualFields: ["silhouette", "neckline"],
    });

    const state = tester.getState();
    expect(state.rows).toEqual([]);
    expect(state.manualFields).toEqual(["Silhouette", "Neckline"]);
    // "Nothing to add" is reserved for an extraction that ran; the
    // enter-by-hand line is the only line this sheet shows.
    expect(reviewSheetHasNothingToAdd(state)).toBe(false);
    expect(reviewSheetStage(state)).toBeNull();
    expect(reviewSheetOffersApply(state)).toBe(false);
    expect(reviewSheetCanApply(state)).toBe(false);
  });

  test("the transcript arrives beside the proposed fields", () => {
    const tester = opened();
    expect(tester.getState().phase).toBe("transcribing");

    tester.send({ type: "transcript-arrived", generation: 7, transcript: "a cream wool coat" });

    expect(tester.getState().transcript).toBe("a cream wool coat");
    expect(reviewSheetStage(tester.getState())).toBe("Sorting into fields");
  });

  test("a transcript that settles after the first rows still reads beside the fields", () => {
    const tester = opened();
    tester.send({
      type: "rows-arrived",
      generation: 7,
      candidates: { categoryId: "Coat" },
      complete: false,
    });
    const before = tester.getState();
    expect(before.phase).toBe("review");

    tester.send({ type: "transcript-arrived", generation: 7, transcript: "a cream wool coat" });

    const state = tester.getState();
    expect(state.transcript).toBe("a cream wool coat");
    expect(state.phase).toBe("review");
    expect(state.pending).toBe(before.pending);
    expect(state.rows).toBe(before.rows);
  });
});
