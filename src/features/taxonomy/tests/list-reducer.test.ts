import {
  createInitialTaxonomyListState,
  taxonomyListReducer,
  type TaxonomyListEvent,
  type TaxonomyListState,
} from "../lib/list-reducer";

const DRESS = "category-dress";
const SPRING = "collection-spring";

function send(state: TaxonomyListState, ...events: TaxonomyListEvent[]): TaxonomyListState {
  return events.reduce((next, event) => taxonomyListReducer(next, event).state, state);
}

/** The one question the delete control opens. */
function askToDelete(kind: "category" | "collection", id: string): TaxonomyListState {
  return send(createInitialTaxonomyListState(), { type: "delete-requested", kind, id });
}

describe("the taxonomy list's new-entry sheet", () => {
  test("starts closed with no draft", () => {
    expect(createInitialTaxonomyListState()).toEqual({
      newEntry: { kind: null, name: "", year: "", error: null },
      confirming: null,
    });
  });

  test("opening it for a Collection starts a blank Collection draft", () => {
    const opened = send(createInitialTaxonomyListState(), {
      type: "new-entry-opened",
      kind: "collection",
    });

    expect(opened.newEntry).toEqual({ kind: "collection", name: "", year: "", error: null });
  });

  test("a refusal keeps the sheet, the typed name, and the message", () => {
    const refused = send(
      createInitialTaxonomyListState(),
      { type: "new-entry-opened", kind: "category" },
      { type: "new-entry-name-changed", name: "Dress" },
      { type: "new-entry-refused", message: "That category is already in the list." },
    );

    expect(refused.newEntry).toEqual({
      kind: "category",
      name: "Dress",
      year: "",
      error: "That category is already in the list.",
    });
  });

  test("editing the name clears an earlier refusal", () => {
    const typed = send(
      createInitialTaxonomyListState(),
      { type: "new-entry-opened", kind: "category" },
      { type: "new-entry-refused", message: "That category is already in the list." },
      { type: "new-entry-name-changed", name: "Knitwear" },
    );

    expect(typed.newEntry.error).toBeNull();
    expect(typed.newEntry.name).toBe("Knitwear");
  });

  test("editing the year clears an earlier refusal", () => {
    const typed = send(
      createInitialTaxonomyListState(),
      { type: "new-entry-opened", kind: "collection" },
      {
        type: "new-entry-refused",
        message: "A collection year must be a whole number between 1 and 9999.",
      },
      { type: "new-entry-year-changed", year: "2027" },
    );

    expect(typed.newEntry.error).toBeNull();
    expect(typed.newEntry.year).toBe("2027");
  });

  test("a completed create closes the sheet and drops the draft", () => {
    const created = send(
      createInitialTaxonomyListState(),
      { type: "new-entry-opened", kind: "category" },
      { type: "new-entry-name-changed", name: "Knitwear" },
      { type: "new-entry-created" },
    );

    expect(created.newEntry).toEqual({ kind: null, name: "", year: "", error: null });
  });

  test("closing the sheet drops the draft", () => {
    const closed = send(
      createInitialTaxonomyListState(),
      { type: "new-entry-opened", kind: "collection" },
      { type: "new-entry-year-changed", year: "2027" },
      { type: "new-entry-closed" },
    );

    expect(closed.newEntry).toEqual({ kind: null, name: "", year: "", error: null });
  });
});

describe("the taxonomy list's delete confirmation", () => {
  test("a row's trash control asks about that row", () => {
    expect(askToDelete("category", DRESS).confirming).toEqual({ kind: "category", id: DRESS });
  });

  test("Keep writes nothing", () => {
    const asked = askToDelete("collection", SPRING);

    expect(taxonomyListReducer(asked, { type: "delete-dismissed" })).toEqual({
      state: { ...asked, confirming: null },
      effects: [],
    });
  });

  test("Delete writes the removal it asked about and closes the question", () => {
    const asked = askToDelete("category", DRESS);

    expect(taxonomyListReducer(asked, { type: "delete-confirmed" })).toEqual({
      state: { ...asked, confirming: null },
      effects: [{ type: "remove-entry", kind: "category", id: DRESS }],
    });
  });

  test("Delete without a question writes nothing", () => {
    const initial = createInitialTaxonomyListState();

    expect(taxonomyListReducer(initial, { type: "delete-confirmed" })).toEqual({
      state: initial,
      effects: [],
    });
  });
});
