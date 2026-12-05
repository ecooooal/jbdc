import type { Collection } from "@/features/taxonomy";
import { taxonomySelection, type TaxonomySelectionInput } from "../lib/taxonomy-selection";

const DRESS = "category-dress";
const KNITWEAR = "category-knitwear";
const SS24 = "collection-ss24";

/** The live rows the picker currently offers. */
const LIVE_CATEGORIES = [{ id: KNITWEAR, name: "Knitwear" }];
const LIVE_COLLECTIONS: Collection[] = [{ id: SS24, name: "SS24", year: 2022 }];

/** What the name read resolves, deleted rows included. */
const NAMES = new Map([
  [DRESS, "Dress"],
  [SS24, "SS24 (2022)"],
]);

/** The pair as a caller reads it, with only the readiness under test changed. */
function read(overrides: Partial<TaxonomySelectionInput> = {}) {
  return taxonomySelection({
    ids: { categoryId: null, collectionId: null },
    names: new Map(),
    categories: LIVE_CATEGORIES,
    collections: LIVE_COLLECTIONS,
    pickerReady: true,
    ...overrides,
  });
}

describe("the taxonomy pair selector", () => {
  test("a ready picker marks a stored value whose row left its list", () => {
    const pair = read({
      ids: { categoryId: DRESS, collectionId: null },
      names: NAMES,
      categories: LIVE_CATEGORIES,
    });

    expect(pair.category.value).toEqual({ id: DRESS, name: "Dress (removed)", removed: true });
    expect(pair.category.items).toEqual([
      { id: KNITWEAR, name: "Knitwear", removed: false },
      { id: DRESS, name: "Dress (removed)", removed: true },
    ]);
    expect(pair.sentence).toEqual({
      parts: [
        { label: "Dress (removed)", removed: true },
        { label: "No collection", removed: false },
      ],
      text: "Dress (removed) · No collection",
    });
  });

  test("a not-ready picker shows the stored name with no marker and no extra row", () => {
    const pair = read({
      ids: { categoryId: DRESS, collectionId: null },
      names: NAMES,
      categories: [],
      collections: [],
      pickerReady: false,
    });

    expect(pair.category.value).toEqual({ id: DRESS, name: "Dress", removed: false });
    expect(pair.category.items).toEqual([]);
    expect(pair.sentence.text).toBe("Dress · No collection");
  });

  test("a not-ready picker with no name returns no value", () => {
    const pair = read({
      ids: { categoryId: DRESS, collectionId: null },
      categories: [],
      pickerReady: false,
    });

    expect(pair.category.value).toBeNull();
    expect(pair.sentence).toEqual({
      parts: null,
      text: "No category or collection",
    });
  });

  test("a ready picker with no live row and no name returns no value", () => {
    const pair = read({ ids: { categoryId: DRESS, collectionId: null } });

    expect(pair.category.value).toBeNull();
    expect(pair.category.items).toEqual(LIVE_CATEGORIES.map((row) => ({ ...row, removed: false })));
  });

  test("a stored name wins over a stale live label", () => {
    const pair = read({
      ids: { categoryId: KNITWEAR, collectionId: null },
      names: new Map([[KNITWEAR, "Knitwear"]]),
      categories: [{ id: KNITWEAR, name: "Stale" }],
    });

    expect(pair.category.value).toEqual({ id: KNITWEAR, name: "Knitwear", removed: false });
  });

  test("a live id with no stored name takes the live label", () => {
    const pair = read({ ids: { categoryId: KNITWEAR, collectionId: null } });

    expect(pair.category.value).toEqual({ id: KNITWEAR, name: "Knitwear", removed: false });
    expect(pair.category.value?.removed).toBe(false);
  });

  test("a Collection's rows and sentence carry its year", () => {
    const pair = read({ ids: { categoryId: null, collectionId: SS24 } });

    expect(pair.collection.value).toEqual({
      id: SS24,
      name: "SS24 (2022)",
      removed: false,
    });
    expect(pair.collection.items).toEqual([{ id: SS24, name: "SS24 (2022)", removed: false }]);
    expect(pair.sentence.text).toBe("No category · SS24 (2022)");
  });

  test("a removed Collection keeps its year and takes the marker", () => {
    const pair = read({
      ids: { categoryId: null, collectionId: SS24 },
      names: NAMES,
      collections: [],
    });

    expect(pair.collection.value).toEqual({
      id: SS24,
      name: "SS24 (2022) (removed)",
      removed: true,
    });
    expect(pair.sentence.text).toBe("No category · SS24 (2022) (removed)");
  });
});
