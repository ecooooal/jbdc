import {
  taxonomySelection,
  taxonomySummary,
  type TaxonomySelection,
} from "../lib/edit-design-reducer";
import { DESIGN, DESIGN_ID, DRESS, KNITWEAR, NOW, visit } from "./edit-design-fixtures";

/** The live picker list: the one Category still offered. */
const LIVE_CATEGORIES = [{ id: KNITWEAR, name: "Knitwear" }];

/** What the name read resolves, deleted rows included. */
const NAMES = new Map([
  [DRESS, "Dress"],
  [KNITWEAR, "Knitwear"],
  ["category-hat", "Hat"],
]);

/** The visit's current Category list, read the way the screen reads it. */
function categorySelection(names = NAMES, live = LIVE_CATEGORIES): TaxonomySelection {
  return taxonomySelection(visit().getState().draft.categoryId, names, live);
}

describe("the visit's taxonomy values", () => {
  test("the summary shows a deleted Category's name from the name read", () => {
    const category = categorySelection();
    const collection = taxonomySelection(null, new Map(), []);

    expect(taxonomySummary(category, collection)).toBe("Dress (removed) · No collection");
  });

  test("the summary shows a deleted Collection's label with its year", () => {
    const category = taxonomySelection(null, new Map(), []);
    const collection = taxonomySelection(
      "collection-ss24",
      new Map([["collection-ss24", "SS24 (2022)"]]),
      [],
    );

    expect(taxonomySummary(category, collection)).toBe("No category · SS24 (2022) (removed)");
  });

  test("the picker offers the current deleted Category as the chosen row", () => {
    const category = categorySelection();

    expect(category.value).toEqual({ id: DRESS, name: "Dress (removed)", removed: true });
    expect(category.items).toEqual([
      { id: KNITWEAR, name: "Knitwear", removed: false },
      category.value,
    ]);
  });

  test("the picker offers no removed Category that is not the current value", () => {
    const category = categorySelection();

    expect(category.items.map((item) => item.name)).toEqual(["Knitwear", "Dress (removed)"]);
    expect(category.items.some((item) => item.name.startsWith("Hat"))).toBe(false);
  });

  test("a live value's label comes from the name read, not the picker row", () => {
    const category = taxonomySelection(KNITWEAR, NAMES, [{ id: KNITWEAR, name: "Stale" }]);

    expect(category.value).toEqual({ id: KNITWEAR, name: "Knitwear", removed: false });
  });

  test("clearing the Category writes no value", () => {
    const tester = visit();

    tester.send({ type: "choice-chosen", field: "categoryId", value: null, now: NOW });

    expect(tester.getEffects()).toEqual([
      {
        type: "write-design",
        designId: DESIGN_ID,
        changes: { fields: { categoryId: null } },
        now: NOW,
      },
    ]);
  });

  test("choosing a live Category replaces the removed value", () => {
    const tester = visit();

    expect(
      taxonomySelection(tester.getState().draft.categoryId, NAMES, LIVE_CATEGORIES).value,
    ).toEqual({ id: DRESS, name: "Dress (removed)", removed: true });

    tester.send({ type: "choice-chosen", field: "categoryId", value: KNITWEAR, now: NOW });
    tester.send({
      type: "drafts-written",
      design: { ...DESIGN, categoryId: KNITWEAR },
      patch: { categoryId: KNITWEAR },
    });

    const replaced = taxonomySelection(tester.getState().draft.categoryId, NAMES, LIVE_CATEGORIES);

    expect(replaced.value).toEqual({ id: KNITWEAR, name: "Knitwear", removed: false });
    expect(replaced.items.some((item) => item.removed)).toBe(false);
  });
});
