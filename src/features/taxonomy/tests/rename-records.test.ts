import { eq } from "drizzle-orm";
import { categories, collections, designEvents } from "@/features/database";
import { createTempDatabase } from "@/features/database/testing";
import { createStoredDesign } from "@/features/designs/testing";
import {
  COLLECTION_YEAR_MAX,
  COLLECTION_YEAR_MIN,
  deleteCategory,
  deleteCollection,
  listCategories,
  listCollections,
  renameCategory,
  renameCollection,
  renameTaxonomyEntry,
  TAXONOMY_NAME_MAX_LENGTH,
} from "../lib/records";
import { createStoredCategory, createStoredCollection } from "../testing";

let database: ReturnType<typeof createTempDatabase>["database"];
let dispose: () => void;

beforeEach(() => {
  ({ database, dispose } = createTempDatabase());
});

afterEach(() => {
  dispose();
});

/** The stored Category row, so a test can see what the write did not touch. */
function categoryRow(id: string) {
  return database.db.select().from(categories).where(eq(categories.id, id)).get();
}

/** The stored Collection row, so a test can see what the write did not touch. */
function collectionRow(id: string) {
  return database.db.select().from(collections).where(eq(collections.id, id)).get();
}

describe("renaming a Category", () => {
  test("stores the trimmed name and leaves the rest of the row alone", () => {
    const knitwear = createStoredCategory(database, { name: "Knitwear" }, 10);

    expect(renameCategory(database, knitwear.id, { name: "  Tailoring  " })).toEqual({
      kind: "stored",
      category: { id: knitwear.id, name: "Tailoring" },
    });

    expect(categoryRow(knitwear.id)).toMatchObject({
      id: knitwear.id,
      name: "Tailoring",
      seedKey: null,
      createdAt: 10,
      deletedAt: null,
    });
    expect(listCategories(database)).toContainEqual({ id: knitwear.id, name: "Tailoring" });
  });

  test("an unchanged save stores the same row and answers it", () => {
    const knitwear = createStoredCategory(database, { name: "Knitwear" }, 10);

    expect(renameCategory(database, knitwear.id, { name: " Knitwear " })).toEqual({
      kind: "stored",
      category: knitwear,
    });
    expect(categoryRow(knitwear.id)).toEqual({
      id: knitwear.id,
      name: "Knitwear",
      seedKey: null,
      createdAt: 10,
      deletedAt: null,
    });
  });

  test("refuses a blank or over-long name without writing", () => {
    const knitwear = createStoredCategory(database, { name: "Knitwear" });

    expect(renameCategory(database, knitwear.id, { name: " \n\t " })).toEqual({
      kind: "refused",
      field: "name",
      message: "A category needs a name.",
    });
    expect(
      renameCategory(database, knitwear.id, {
        name: "a".repeat(TAXONOMY_NAME_MAX_LENGTH + 1),
      }),
    ).toEqual({
      kind: "refused",
      field: "name",
      message: `A category name can be at most ${TAXONOMY_NAME_MAX_LENGTH} characters.`,
    });

    expect(categoryRow(knitwear.id)?.name).toBe("Knitwear");
  });

  test("accepts a name at the limit", () => {
    const knitwear = createStoredCategory(database, { name: "Knitwear" });
    const boundary = "a".repeat(TAXONOMY_NAME_MAX_LENGTH);
    const result = renameCategory(database, knitwear.id, { name: boundary });

    if (result.kind !== "stored") throw new Error("the rename should have stored");

    expect(result.category.name).toBe(boundary);
    expect(categoryRow(knitwear.id)?.name).toBe(boundary);
  });

  test("refuses a live Category's name and names its label", () => {
    const dress = listCategories(database).find((category) => category.name === "Dress");
    if (!dress) throw new Error("the Dress seed should be listed");
    const knitwear = createStoredCategory(database, { name: "Knitwear" });

    expect(renameCategory(database, knitwear.id, { name: " Dress " })).toEqual({
      kind: "refused",
      field: "name",
      message: "Dress is already in the list.",
    });

    expect(categoryRow(knitwear.id)?.name).toBe("Knitwear");
    expect(listCategories(database).filter((category) => category.name === "Dress")).toEqual([
      dress,
    ]);
  });

  test("refuses a name only a removed Category holds and leaves it removed", () => {
    const removed = createStoredCategory(database, { name: "Knitwear" }, 10);
    deleteCategory(database, removed.id, 20);
    const tailoring = createStoredCategory(database, { name: "Tailoring" });

    expect(renameCategory(database, tailoring.id, { name: "Knitwear" })).toEqual({
      kind: "refused",
      field: "name",
      message: "Knitwear is already in the list.",
    });

    expect(categoryRow(removed.id)?.deletedAt).toBe(20);
    expect(categoryRow(tailoring.id)?.name).toBe("Tailoring");
    expect(listCategories(database)).toContainEqual(tailoring);
  });

  test("answers entry-missing for an unknown or removed Category and writes nothing", () => {
    expect(renameCategory(database, "no-such-category", { name: "Knitwear" })).toEqual({
      kind: "entry-missing",
    });

    const removed = createStoredCategory(database, { name: "Tailoring" });
    deleteCategory(database, removed.id, 10);

    expect(renameCategory(database, removed.id, { name: "Knitwear" })).toEqual({
      kind: "entry-missing",
    });
    expect(categoryRow(removed.id)?.name).toBe("Tailoring");
    expect(listCategories(database).map((category) => category.name)).not.toContain("Knitwear");
  });

  test("writes no Event for a Design that uses the Category", () => {
    const knitwear = createStoredCategory(database, { name: "Knitwear" });
    createStoredDesign(database, { name: "Ribbed top", categoryId: knitwear.id });

    renameCategory(database, knitwear.id, { name: "Tailoring" });

    expect(database.db.select().from(designEvents).all()).toEqual([]);
  });
});

describe("renaming a Collection", () => {
  test("stores a new name and year and leaves the rest of the row alone", () => {
    const spring = createStoredCollection(database, { name: "Spring", year: 2027 }, 10);

    expect(renameCollection(database, spring.id, { name: " Autumn ", year: 2028 })).toEqual({
      kind: "stored",
      collection: {
        id: spring.id,
        name: "Autumn",
        year: 2028,
      },
    });

    expect(collectionRow(spring.id)).toMatchObject({
      id: spring.id,
      name: "Autumn",
      year: 2028,
      createdAt: 10,
      deletedAt: null,
    });
    expect(listCollections(database)).toContainEqual({
      id: spring.id,
      name: "Autumn",
      year: 2028,
    });
  });

  test("allows a year-only change", () => {
    const spring = createStoredCollection(database, { name: "Spring", year: 2027 });

    expect(renameCollection(database, spring.id, { name: "Spring", year: 2028 })).toEqual({
      kind: "stored",
      collection: { id: spring.id, name: "Spring", year: 2028 },
    });
    expect(listCollections(database)).toEqual([{ ...spring, year: 2028 }]);
  });

  test("allows the year to be cleared and the boundary years", () => {
    const cleared = createStoredCollection(database, { name: "Spring", year: 2027 });
    const first = createStoredCollection(database, { name: "First", year: 2027 });
    const last = createStoredCollection(database, { name: "Last", year: 2027 });

    expect(renameCollection(database, cleared.id, { name: "Spring", year: null })).toEqual({
      kind: "stored",
      collection: { id: cleared.id, name: "Spring", year: null },
    });
    expect(
      renameCollection(database, first.id, { name: "First", year: COLLECTION_YEAR_MIN }),
    ).toEqual({
      kind: "stored",
      collection: { id: first.id, name: "First", year: COLLECTION_YEAR_MIN },
    });
    expect(
      renameCollection(database, last.id, { name: "Last", year: COLLECTION_YEAR_MAX }),
    ).toEqual({
      kind: "stored",
      collection: { id: last.id, name: "Last", year: COLLECTION_YEAR_MAX },
    });
  });

  test("an unchanged save stores the same row and answers it", () => {
    const spring = createStoredCollection(database, { name: "Spring", year: 2027 }, 10);

    expect(renameCollection(database, spring.id, { name: " Spring ", year: 2027 })).toEqual({
      kind: "stored",
      collection: spring,
    });
    expect(collectionRow(spring.id)).toEqual({
      id: spring.id,
      name: "Spring",
      year: 2027,
      createdAt: 10,
      deletedAt: null,
    });
  });

  test.each([-1, 0, COLLECTION_YEAR_MAX + 1, 2027.5, Number.NaN])(
    "refuses the year %p through the year field without writing",
    (year) => {
      const spring = createStoredCollection(database, { name: "Spring", year: 2027 });

      expect(renameCollection(database, spring.id, { name: "Spring", year })).toEqual({
        kind: "refused",
        field: "year",
        message: `A collection year must be a whole number between ${COLLECTION_YEAR_MIN} and ${COLLECTION_YEAR_MAX}.`,
      });

      expect(collectionRow(spring.id)?.year).toBe(2027);
    },
  );

  test("refuses a live Collection's key and names its label", () => {
    const spring = createStoredCollection(database, { name: "Spring", year: 2027 });
    const autumn = createStoredCollection(database, { name: "Autumn", year: 2028 });

    expect(renameCollection(database, autumn.id, { name: "Spring", year: 2027 })).toEqual({
      kind: "refused",
      field: "name",
      message: "Spring (2027) is already in the list.",
    });

    expect(collectionRow(autumn.id)).toMatchObject({ name: "Autumn", year: 2028 });
    expect(collectionRow(spring.id)).toMatchObject({ name: "Spring", year: 2027 });
  });

  test("refuses a key only a removed Collection holds and leaves it removed", () => {
    const removed = createStoredCollection(database, { name: "Spring", year: 2027 }, 10);
    deleteCollection(database, removed.id, 20);
    const autumn = createStoredCollection(database, { name: "Autumn", year: 2028 });

    expect(renameCollection(database, autumn.id, { name: "Spring", year: 2027 })).toEqual({
      kind: "refused",
      field: "name",
      message: "Spring (2027) is already in the list.",
    });

    expect(collectionRow(removed.id)?.deletedAt).toBe(20);
    expect(collectionRow(autumn.id)).toMatchObject({ name: "Autumn", year: 2028 });
  });

  test("answers entry-missing for an unknown or removed Collection and writes nothing", () => {
    expect(
      renameCollection(database, "no-such-collection", { name: "Spring", year: 2027 }),
    ).toEqual({ kind: "entry-missing" });

    const removed = createStoredCollection(database, { name: "Autumn", year: 2028 });
    deleteCollection(database, removed.id, 10);

    expect(renameCollection(database, removed.id, { name: "Spring", year: 2027 })).toEqual({
      kind: "entry-missing",
    });
    expect(collectionRow(removed.id)).toMatchObject({ name: "Autumn", year: 2028 });
  });
});

describe("renaming a taxonomy entry", () => {
  test("renames a Category and rebuilds its Designs in the one transaction", () => {
    const knitwear = createStoredCategory(database, { name: "Knitwear" });
    const rebuild = jest.fn();

    expect(
      renameTaxonomyEntry(
        database,
        "category",
        knitwear.id,
        { name: " Tailoring ", year: "" },
        rebuild,
      ),
    ).toEqual({ kind: "stored", entry: { id: knitwear.id, name: "Tailoring" } });

    expect(rebuild).toHaveBeenCalledTimes(1);
    expect(rebuild).toHaveBeenCalledWith(expect.anything(), "category", knitwear.id);
    expect(listCategories(database)).toContainEqual({ id: knitwear.id, name: "Tailoring" });
  });

  test("turns a Collection's typed year into the stored key", () => {
    const spring = createStoredCollection(database, { name: "Spring", year: 2027 });
    const rebuild = jest.fn();

    expect(
      renameTaxonomyEntry(
        database,
        "collection",
        spring.id,
        { name: "Spring", year: "2028" },
        rebuild,
      ),
    ).toEqual({
      kind: "stored",
      entry: { id: spring.id, name: "Spring", year: 2028 },
    });

    expect(collectionRow(spring.id)?.year).toBe(2028);
    expect(rebuild).toHaveBeenCalledWith(expect.anything(), "collection", spring.id);
  });

  test("answers entry-missing for a missing or removed target and rebuilds nothing", () => {
    const rebuild = jest.fn();

    expect(
      renameTaxonomyEntry(
        database,
        "category",
        "no-such-category",
        { name: "Knitwear", year: "" },
        rebuild,
      ),
    ).toEqual({ kind: "entry-missing" });

    const removed = createStoredCategory(database, { name: "Tailoring" });
    deleteCategory(database, removed.id, 10);

    expect(
      renameTaxonomyEntry(
        database,
        "category",
        removed.id,
        { name: "Knitwear", year: "" },
        rebuild,
      ),
    ).toEqual({ kind: "entry-missing" });
    expect(rebuild).not.toHaveBeenCalled();
  });

  test("a refusal writes nothing and rebuilds no search text", () => {
    const knitwear = createStoredCategory(database, { name: "Knitwear" });
    const rebuild = jest.fn();

    expect(
      renameTaxonomyEntry(database, "category", knitwear.id, { name: "Dress", year: "" }, rebuild),
    ).toEqual({
      kind: "refused",
      field: "name",
      message: "Dress is already in the list.",
    });

    expect(rebuild).not.toHaveBeenCalled();
    expect(categoryRow(knitwear.id)?.name).toBe("Knitwear");
  });

  test("rolls the rename back when the rebuild throws", () => {
    const knitwear = createStoredCategory(database, { name: "Knitwear" });

    expect(() =>
      renameTaxonomyEntry(
        database,
        "category",
        knitwear.id,
        { name: "Tailoring", year: "" },
        () => {
          throw new Error("rebuild failed");
        },
      ),
    ).toThrow("rebuild failed");

    expect(categoryRow(knitwear.id)?.name).toBe("Knitwear");
  });
});
