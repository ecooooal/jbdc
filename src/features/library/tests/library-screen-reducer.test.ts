import { DESIGN_STATUSES } from "@/features/database";
import { designStatusLabel } from "@/features/designs";
import { createReducerTester } from "@/shared/testing/reducer-tester";
import { DEFAULT_LIBRARY_FILTER, type LibraryFilter } from "../lib/filter";
import {
  createInitialLibraryScreenState,
  libraryEmptyState,
  libraryNoMatchActionLabel,
  libraryPills,
  libraryScreenReducer,
  type LibraryPillNames,
  type LibraryScreenEvent,
} from "../lib/library-screen-reducer";

/** The Design every press fixture names. */
const DESIGN_ID = "design-silk-slip";

/** Two list ids each, so a facet can be named or counted. */
const SPRING = "collection-spring";
const AUTUMN = "collection-autumn";
const SILK = "material-silk";
const WOOL = "material-wool";

/** The owner-facing names the pills resolve from the live lists. */
const NAMES: LibraryPillNames = {
  status: designStatusLabel,
  collection: (id) => ({ [SPRING]: "Spring (2027)", [AUTUMN]: "Autumn" })[id] ?? id,
  material: (id) => ({ [SILK]: "Silk crêpe", [WOOL]: "Wool" })[id] ?? id,
};

/** Drives the Library reducer with the sequence of events and answers what settled. */
function library(...events: LibraryScreenEvent[]) {
  const tester = createReducerTester(libraryScreenReducer, createInitialLibraryScreenState());

  for (const event of events) tester.send(event);

  return tester;
}

/** A filter equal to the default except for the given facets. */
function filter(changes: Partial<LibraryFilter>): LibraryFilter {
  return { ...DEFAULT_LIBRARY_FILTER, ...changes };
}

describe("pressing a Library card", () => {
  test("a touch-down dips the card until the finger lifts", () => {
    const tester = library({ type: "press-started", designId: DESIGN_ID });

    expect(tester.getState().press).toEqual({ designId: DESIGN_ID, phase: "down" });
    expect(tester.getEffects()).toEqual([]);

    tester.send({ type: "press-released", designId: DESIGN_ID });

    expect(tester.getState().press).toBeNull();
    expect(tester.getEffects()).toEqual([]);
  });

  test("a tap holds the highlight and asks for the cards to open", () => {
    const tester = library({ type: "card-tapped", designId: DESIGN_ID });

    expect(tester.getState().press).toEqual({ designId: DESIGN_ID, phase: "holding" });
    expect(tester.getEffects()).toEqual([{ type: "hold-cards-open", designId: DESIGN_ID }]);
  });

  test("a second tap while the highlight holds opens nothing more", () => {
    const tester = library(
      { type: "card-tapped", designId: DESIGN_ID },
      { type: "card-tapped", designId: DESIGN_ID },
    );

    expect(tester.getEffects()).toEqual([{ type: "hold-cards-open", designId: DESIGN_ID }]);
  });

  test("a lift during the held beat leaves the highlight up", () => {
    const tester = library(
      { type: "card-tapped", designId: DESIGN_ID },
      { type: "press-released", designId: DESIGN_ID },
    );

    expect(tester.getState().press).toEqual({ designId: DESIGN_ID, phase: "holding" });
  });

  test("the held beat elapsing clears the highlight and opens the Design", () => {
    const tester = library(
      { type: "card-tapped", designId: DESIGN_ID },
      { type: "hold-elapsed", designId: DESIGN_ID },
    );

    expect(tester.getState().press).toBeNull();
    expect(tester.getEffects()).toEqual([
      { type: "hold-cards-open", designId: DESIGN_ID },
      { type: "open-design", designId: DESIGN_ID },
    ]);
  });

  test("a held beat for another Design opens nothing", () => {
    const tester = library(
      { type: "card-tapped", designId: DESIGN_ID },
      { type: "hold-elapsed", designId: "design-other" },
    );

    expect(tester.getState().press).toEqual({ designId: DESIGN_ID, phase: "holding" });
    expect(tester.getEffects()).toEqual([{ type: "hold-cards-open", designId: DESIGN_ID }]);
  });
});

describe("the search sheet", () => {
  test("a launch opens the default filter, no draft, and no sheet", () => {
    expect(createInitialLibraryScreenState()).toEqual({
      press: null,
      filter: DEFAULT_LIBRARY_FILTER,
      queryDraft: "",
      sheet: null,
    });
  });

  test("Search opens the sheet with the current query as its draft", () => {
    const tester = library(
      { type: "search-pressed" },
      { type: "query-changed", text: "silk" },
      { type: "query-submitted" },
      { type: "search-pressed" },
    );

    expect(tester.getState()).toMatchObject({
      queryDraft: "silk",
      sheet: "search",
    });
  });

  test("typing fills the draft and leaves the filter alone", () => {
    const tester = library(
      { type: "search-pressed" },
      { type: "query-changed", text: "sil" },
      { type: "query-changed", text: "silk" },
    );

    expect(tester.getState()).toMatchObject({
      filter: DEFAULT_LIBRARY_FILTER,
      queryDraft: "silk",
      sheet: "search",
    });
  });

  test("submitting trims the query, closes the sheet, and keeps the facets", () => {
    const tester = library(
      { type: "collection-toggled", collectionId: SPRING },
      { type: "search-pressed" },
      { type: "query-changed", text: "  silk  " },
      { type: "query-submitted" },
    );

    expect(tester.getState()).toMatchObject({
      filter: filter({ text: "silk", collectionIds: [SPRING] }),
      queryDraft: "silk",
      sheet: null,
    });
  });

  test("an empty submit clears the query", () => {
    const tester = library(
      { type: "search-pressed" },
      { type: "query-changed", text: "silk" },
      { type: "query-submitted" },
      { type: "search-pressed" },
      { type: "query-changed", text: "   " },
      { type: "query-submitted" },
    );

    expect(tester.getState().filter.text).toBe("");
  });

  test("dismissing the sheet leaves the query unchanged and drops the draft", () => {
    const tester = library(
      { type: "search-pressed" },
      { type: "query-changed", text: "silk" },
      { type: "query-submitted" },
      { type: "search-pressed" },
      { type: "query-changed", text: "wool" },
      { type: "sheet-dismissed" },
    );

    expect(tester.getState()).toMatchObject({
      filter: filter({ text: "silk" }),
      queryDraft: "silk",
      sheet: null,
    });
  });

  test("the query pill's X clears the query alone", () => {
    const tester = library(
      { type: "search-pressed" },
      { type: "query-changed", text: "silk" },
      { type: "query-submitted" },
      { type: "collection-toggled", collectionId: SPRING },
      { type: "query-cleared" },
    );

    expect(tester.getState().filter).toEqual(filter({ collectionIds: [SPRING] }));
    expect(tester.getState().queryDraft).toBe("");
  });
});

describe("the filter sheet", () => {
  test("Filter opens the sheet", () => {
    const tester = library({ type: "filter-pressed" });

    expect(tester.getState().sheet).toBe("filter");
  });

  test("a Status toggles on and off, applying live", () => {
    const tester = library(
      { type: "filter-pressed" },
      { type: "status-toggled", status: "rejected" },
    );

    expect(tester.getState().filter.statuses).toEqual([
      ...DEFAULT_LIBRARY_FILTER.statuses,
      "rejected",
    ]);
    expect(tester.getState().sheet).toBe("filter");

    tester.send({ type: "status-toggled", status: "rejected" });

    expect(tester.getState().filter.statuses).toEqual(DEFAULT_LIBRARY_FILTER.statuses);
  });

  test("Collection and Material toggles apply live", () => {
    const tester = library(
      { type: "filter-pressed" },
      { type: "collection-toggled", collectionId: SPRING },
      { type: "collection-toggled", collectionId: AUTUMN },
      { type: "material-toggled", materialId: SILK },
    );

    expect(tester.getState().filter.collectionIds).toEqual([SPRING, AUTUMN]);
    expect(tester.getState().filter.materialIds).toEqual([SILK]);
  });

  test("Done closes the sheet and keeps what was chosen", () => {
    const tester = library(
      { type: "filter-pressed" },
      { type: "status-toggled", status: "rejected" },
      { type: "sheet-dismissed" },
    );

    expect(tester.getState().sheet).toBeNull();
    expect(tester.getState().filter.statuses).toContain("rejected");
  });

  test("Clear filters resets the three facets and keeps the query", () => {
    const tester = library(
      { type: "search-pressed" },
      { type: "query-changed", text: "silk" },
      { type: "query-submitted" },
      { type: "status-toggled", status: "rejected" },
      { type: "collection-toggled", collectionId: SPRING },
      { type: "material-toggled", materialId: SILK },
      { type: "filters-cleared" },
    );

    expect(tester.getState().filter).toEqual(filter({ text: "silk" }));
  });

  test("Show all statuses selects five Statuses", () => {
    const tester = library({ type: "all-statuses-shown" });

    expect(tester.getState().filter.statuses).toEqual([...DESIGN_STATUSES]);
    expect(tester.getState().filter.statuses).toHaveLength(5);
  });

  test("a facet pill opens the filter sheet and the query pill opens search prefilled", () => {
    const facet = library(
      { type: "search-pressed" },
      { type: "query-changed", text: "silk" },
      { type: "query-submitted" },
      { type: "pill-pressed", facet: "status" },
    );

    expect(facet.getState().sheet).toBe("filter");

    const query = facet;
    query.send({ type: "sheet-dismissed" });
    query.send({ type: "pill-pressed", facet: "query" });

    expect(query.getState()).toMatchObject({ sheet: "search", queryDraft: "silk" });
  });
});

describe("the pills", () => {
  test("the default filter shows no pills", () => {
    expect(libraryPills(DEFAULT_LIBRARY_FILTER, NAMES)).toEqual([]);
  });

  test("a query produces the query pill", () => {
    expect(libraryPills(filter({ text: "silk" }), NAMES)).toEqual([
      { kind: "query", text: "silk" },
    ]);
  });

  test("one Status names the Status pill", () => {
    expect(libraryPills(filter({ statuses: ["rejected"] }), NAMES)).toEqual([
      { kind: "status", value: "Rejected" },
    ]);
  });

  test("several Statuses count the Status pill", () => {
    expect(libraryPills(filter({ statuses: ["concept", "approved", "rejected"] }), NAMES)).toEqual([
      { kind: "status", value: "3" },
    ]);
  });

  test("one Collection names the Collection pill", () => {
    expect(libraryPills(filter({ collectionIds: [SPRING] }), NAMES)).toEqual([
      { kind: "collection", value: "Spring (2027)" },
    ]);
  });

  test("several Collections count the Collection pill", () => {
    expect(libraryPills(filter({ collectionIds: [SPRING, AUTUMN] }), NAMES)).toEqual([
      { kind: "collection", value: "2" },
    ]);
  });

  test("one Material names the Material pill", () => {
    expect(libraryPills(filter({ materialIds: [SILK] }), NAMES)).toEqual([
      { kind: "material", value: "Silk crêpe" },
    ]);
  });

  test("a pill's X resets its facet", () => {
    const tester = library(
      { type: "status-toggled", status: "rejected" },
      { type: "collection-toggled", collectionId: SPRING },
      { type: "material-toggled", materialId: SILK },
      { type: "facet-pill-cleared", facet: "status" },
    );

    expect(tester.getState().filter.statuses).toEqual(DEFAULT_LIBRARY_FILTER.statuses);
    expect(tester.getState().filter.collectionIds).toEqual([SPRING]);
    expect(tester.getState().filter.materialIds).toEqual([SILK]);

    tester.send({ type: "facet-pill-cleared", facet: "collection" });

    expect(tester.getState().filter.collectionIds).toEqual([]);

    tester.send({ type: "facet-pill-cleared", facet: "material" });

    expect(tester.getState().filter.materialIds).toEqual([]);
  });
});

describe("the empty state", () => {
  test("an empty catalog chooses the empty-library state", () => {
    expect(
      libraryEmptyState(DEFAULT_LIBRARY_FILTER, {
        designCount: 0,
        catalogHasDesigns: false,
      }),
    ).toBe("empty-library");
  });

  test("a non-default filter chooses the no-match state", () => {
    expect(
      libraryEmptyState(filter({ text: "silk" }), {
        designCount: 0,
        catalogHasDesigns: true,
      }),
    ).toBe("no-match");
  });

  test("the default filter with only rejected Designs chooses no-active", () => {
    expect(
      libraryEmptyState(DEFAULT_LIBRARY_FILTER, {
        designCount: 0,
        catalogHasDesigns: true,
      }),
    ).toBe("no-active");
  });

  test("a matching result chooses no empty state", () => {
    expect(
      libraryEmptyState(filter({ text: "silk" }), {
        designCount: 1,
        catalogHasDesigns: true,
      }),
    ).toBeNull();
  });

  test("the no-match action names what it clears", () => {
    expect(libraryNoMatchActionLabel(filter({ text: "silk" }))).toBe("Clear search");
    expect(libraryNoMatchActionLabel(filter({ statuses: ["rejected"] }))).toBe("Clear filters");
    expect(libraryNoMatchActionLabel(filter({ text: "silk", materialIds: [SILK] }))).toBe(
      "Clear filters and search",
    );
  });

  test("the no-match action returns the default filter and drops the draft", () => {
    const tester = library(
      { type: "search-pressed" },
      { type: "query-changed", text: "silk" },
      { type: "query-submitted" },
      { type: "collection-toggled", collectionId: SPRING },
      { type: "no-match-action-pressed" },
    );

    expect(tester.getState().filter).toEqual(DEFAULT_LIBRARY_FILTER);
    expect(tester.getState().queryDraft).toBe("");
  });
});
