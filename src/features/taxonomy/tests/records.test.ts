import { eq } from "drizzle-orm";
import {
  categories,
  collections,
  designs,
  type Database,
  type LiveReadTable,
} from "@/features/database";
import { createTempDatabase } from "@/features/database/testing";
import { expectLiveReadReruns } from "@/features/database/testing-live";
import { changeStatus, createDesign, getDesignDetail } from "@/features/designs";
import { trashDesign } from "@/features/trash";
import {
  COLLECTION_YEAR_MAX,
  COLLECTION_YEAR_MIN,
  collectionYearFromInput,
  createCategory,
  createCollection,
  deleteCategory,
  deleteCollection,
  InvalidCollectionYearError,
  InvalidTaxonomyNameError,
  listCategories,
  listCollections,
  readTaxonomyManagement,
  taxonomyLabel,
  taxonomyManagementRead,
  taxonomyRead,
  TAXONOMY_NAME_MAX_LENGTH,
} from "../lib/records";

/** Runs a seed create and returns its Design; a refusal fails the test. */
function createStoredDesign(...args: Parameters<typeof createDesign>) {
  const result = createDesign(...args);

  if (result.kind !== "stored") throw new Error(result.message);

  return result.design;
}

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("the Taxonomy live read", () => {
  let database: ReturnType<typeof createTempDatabase>["database"];
  let dispose: () => void;

  beforeEach(() => {
    ({ database, dispose } = createTempDatabase());
  });

  afterEach(() => {
    dispose();
  });

  test("keeps its declared default and reads the lists once", () => {
    expect(taxonomyRead.empty).toEqual({ categories: [], collections: [] });
    expect(taxonomyRead.read(database)).toEqual({
      categories: listCategories(database),
      collections: listCollections(database),
    });
  });

  test("re-runs when either table it reads changes", async () => {
    const writes = new Map<LiveReadTable, (db: Database) => void>([
      [categories, (db) => createCategory(db, { name: "Knitwear" })],
      [collections, (db) => createCollection(db, { name: "Spring 2027", year: 2027 })],
    ]);

    for (const [table, write] of writes) {
      await expectLiveReadReruns(taxonomyRead, table, database, write);
    }
  });
});

describe("the Taxonomy management live read", () => {
  let database: ReturnType<typeof createTempDatabase>["database"];
  let dispose: () => void;

  beforeEach(() => {
    ({ database, dispose } = createTempDatabase());
  });

  afterEach(() => {
    dispose();
  });

  test("re-runs when a Design, a Category, or a Collection changes", async () => {
    const writes = new Map<LiveReadTable, (db: Database) => void>([
      [designs, (db) => createStoredDesign(db, { name: "Silk slip dress" })],
      [categories, (db) => createCategory(db, { name: "Knitwear" })],
      [collections, (db) => createCollection(db, { name: "Spring", year: 2027 })],
    ]);

    for (const [table, write] of writes) {
      await expectLiveReadReruns(taxonomyManagementRead, table, database, write);
    }
  });
});

describe("category records", () => {
  let database: ReturnType<typeof createTempDatabase>["database"];
  let dispose: () => void;

  beforeEach(() => {
    ({ database, dispose } = createTempDatabase());
  });

  afterEach(() => {
    dispose();
  });

  test("lists the seeded garment categories", () => {
    const names = listCategories(database).map((category) => category.name);

    expect(names).toHaveLength(7);
    expect(names).toEqual(
      expect.arrayContaining([
        "Dress",
        "Blouse",
        "Skirt",
        "Pants",
        "Outerwear",
        "Two-piece set",
        "Other",
      ]),
    );
  });

  test("creates a category and returns it ready to select", () => {
    const category = createCategory(database, { name: "  Knitwear  " });

    expect(category.name).toBe("Knitwear");
    expect(category.id).toMatch(UUID_V4);
    expect(listCategories(database)).toContainEqual(category);
  });

  test("refuses a blank category name without writing", () => {
    expect(() => createCategory(database, { name: " \n\t " })).toThrow(InvalidTaxonomyNameError);

    expect(listCategories(database)).toHaveLength(7);
  });

  test("refuses a category name longer than the limit and accepts the boundary", () => {
    expect(() =>
      createCategory(database, { name: "a".repeat(TAXONOMY_NAME_MAX_LENGTH + 1) }),
    ).toThrow(InvalidTaxonomyNameError);
    expect(listCategories(database)).toHaveLength(7);

    const boundary = createCategory(database, { name: "a".repeat(TAXONOMY_NAME_MAX_LENGTH) });

    expect(boundary.name).toHaveLength(TAXONOMY_NAME_MAX_LENGTH);
  });
});

describe("collection records", () => {
  let database: ReturnType<typeof createTempDatabase>["database"];
  let dispose: () => void;

  beforeEach(() => {
    ({ database, dispose } = createTempDatabase());
  });

  afterEach(() => {
    dispose();
  });

  test("creates a collection with no year", () => {
    const collection = createCollection(database, { name: "  Spring  " });

    expect(collection.name).toBe("Spring");
    expect(collection.year).toBeNull();
    expect(collection.id).toMatch(UUID_V4);
    expect(listCollections(database)).toContainEqual(collection);
  });

  test("creates a collection with an integer year", () => {
    const collection = createCollection(database, { name: "Spring 2027", year: 2027 });

    expect(collection).toMatchObject({ name: "Spring 2027", year: 2027 });
    expect(listCollections(database)).toContainEqual(collection);
  });

  test("accepts the first and last year it allows", () => {
    const first = createCollection(database, { name: "First", year: COLLECTION_YEAR_MIN });
    const last = createCollection(database, { name: "Last", year: COLLECTION_YEAR_MAX });

    expect(first.year).toBe(COLLECTION_YEAR_MIN);
    expect(last.year).toBe(COLLECTION_YEAR_MAX);
  });

  test("refuses a blank collection name without writing", () => {
    expect(() => createCollection(database, { name: " \n\t " })).toThrow(InvalidTaxonomyNameError);

    expect(listCollections(database)).toEqual([]);
  });

  test.each([-1, 0, COLLECTION_YEAR_MAX + 1, 2027.5, Number.NaN])(
    "refuses the year %p without writing",
    (year) => {
      expect(() => createCollection(database, { name: "Spring", year })).toThrow(
        InvalidCollectionYearError,
      );

      expect(listCollections(database)).toEqual([]);
    },
  );

  test("reads a typed year as digits or nothing, never zero", () => {
    expect(collectionYearFromInput("")).toBeNull();
    expect(collectionYearFromInput("   ")).toBeNull();
    expect(collectionYearFromInput(" 2027 ")).toBe(2027);
    expect(collectionYearFromInput("abc")).toBeNaN();
    expect(collectionYearFromInput("2027.5")).toBeNaN();
    expect(collectionYearFromInput("0x7ef")).toBeNaN();
    expect(collectionYearFromInput("2027e0")).toBeNaN();
  });
});

describe("a Collection's name and year", () => {
  let database: ReturnType<typeof createTempDatabase>["database"];
  let dispose: () => void;

  beforeEach(() => {
    ({ database, dispose } = createTempDatabase());
  });

  afterEach(() => {
    dispose();
  });

  test("stores two Collections under one name when their years differ", () => {
    const spring2027 = createCollection(database, { name: "Spring", year: 2027 });
    const spring2028 = createCollection(database, { name: "Spring", year: 2028 });

    expect(spring2028.id).not.toBe(spring2027.id);
    expect(listCollections(database)).toHaveLength(2);
    expect(listCollections(database)).toEqual(expect.arrayContaining([spring2027, spring2028]));
  });

  test("refuses a second Collection with the same name and year, naming its label", () => {
    createCollection(database, { name: "Spring", year: 2027 });

    expect(() => createCollection(database, { name: " Spring ", year: 2027 })).toThrow(
      "Spring (2027) is already in the list.",
    );
    expect(() => createCollection(database, { name: "Spring", year: 2027 })).toThrow(
      InvalidTaxonomyNameError,
    );
    expect(listCollections(database)).toHaveLength(1);
  });

  test("refuses two no-year Collections with the same name, naming its label", () => {
    createCollection(database, { name: "Spring" });

    expect(() => createCollection(database, { name: " Spring " })).toThrow(
      "Spring is already in the list.",
    );
    expect(listCollections(database)).toHaveLength(1);
  });

  test("restores a removed Collection when its name and year return", () => {
    const removed = createCollection(database, { name: "Spring", year: 2027 });
    deleteCollection(database, removed.id, 100);

    const restored = createCollection(database, { name: " Spring ", year: 2027 });

    expect(restored).toEqual(removed);
    expect(listCollections(database)).toEqual([removed]);
  });

  test("adds a new entry when a removed Collection's name returns under a new year", () => {
    const removed = createCollection(database, { name: "Spring", year: 2027 });
    deleteCollection(database, removed.id, 100);

    const added = createCollection(database, { name: "Spring", year: 2028 });

    expect(added.id).not.toBe(removed.id);
    expect(listCollections(database)).toEqual([added]);
  });

  test("both reads order shared names by year, with no year first", () => {
    const spring2028 = createCollection(database, { name: "Spring", year: 2028 });
    const springNoYear = createCollection(database, { name: "Spring" });
    const autumn = createCollection(database, { name: "Autumn", year: 2026 });
    const spring2027 = createCollection(database, { name: "Spring", year: 2027 });

    expect(listCollections(database)).toEqual([autumn, springNoYear, spring2027, spring2028]);
    expect(listCollections(database).map(taxonomyLabel)).toEqual([
      "Autumn (2026)",
      "Spring",
      "Spring (2027)",
      "Spring (2028)",
    ]);
    expect(readTaxonomyManagement(database).collections.map(taxonomyLabel)).toEqual([
      "Autumn (2026)",
      "Spring",
      "Spring (2027)",
      "Spring (2028)",
    ]);
  });
});

describe("removing a taxonomy entry", () => {
  let database: ReturnType<typeof createTempDatabase>["database"];
  let dispose: () => void;

  beforeEach(() => {
    ({ database, dispose } = createTempDatabase());
  });

  afterEach(() => {
    dispose();
  });

  test("deleting a Category sets its deleted time and leaves the picker", () => {
    const dress = listCategories(database).find((category) => category.name === "Dress");
    if (!dress) throw new Error("the Dress seed should be listed");

    expect(deleteCategory(database, dress.id, 500)).toEqual({ kind: "removed" });

    expect(listCategories(database).map((category) => category.name)).not.toContain("Dress");
    expect(
      database.db.select().from(categories).where(eq(categories.id, dress.id)).get()?.deletedAt,
    ).toBe(500);
  });

  test("deleting a Collection sets its deleted time and leaves the picker", () => {
    const spring = createCollection(database, { name: "Spring", year: 2027 });

    expect(deleteCollection(database, spring.id, 600)).toEqual({ kind: "removed" });

    expect(listCollections(database)).toEqual([]);
    expect(
      database.db.select().from(collections).where(eq(collections.id, spring.id)).get()?.deletedAt,
    ).toBe(600);
  });

  test("a deleted Category still resolves for an existing Design", () => {
    const dress = listCategories(database).find((category) => category.name === "Dress");
    if (!dress) throw new Error("the Dress seed should be listed");
    const design = createStoredDesign(database, { name: "Silk slip dress", categoryId: dress.id });

    deleteCategory(database, dress.id, 500);

    expect(getDesignDetail(database, design.id)?.category).toBe("Dress");
  });

  test("a deleted Collection still resolves for an existing Design", () => {
    const spring = createCollection(database, { name: "SS24", year: 2022 });
    const design = createStoredDesign(database, {
      name: "Silk slip dress",
      collectionId: spring.id,
    });

    deleteCollection(database, spring.id, 600);

    expect(getDesignDetail(database, design.id)?.collection).toBe("SS24 (2022)");
  });

  test("removing an entry that is not there answers that it is missing", () => {
    expect(deleteCategory(database, "no-such-category", 1)).toEqual({ kind: "entry-missing" });
    expect(deleteCollection(database, "no-such-collection", 1)).toEqual({ kind: "entry-missing" });
  });
});

describe("the taxonomy management read", () => {
  let database: ReturnType<typeof createTempDatabase>["database"];
  let dispose: () => void;

  beforeEach(() => {
    ({ database, dispose } = createTempDatabase());
  });

  afterEach(() => {
    dispose();
  });

  function usageOf(kind: "category" | "collection", id: string): number | undefined {
    const rows = readTaxonomyManagement(database);

    return kind === "category"
      ? rows.categories.find((row) => row.id === id)?.usage
      : rows.collections.find((row) => row.id === id)?.usage;
  }

  test("lists live entries alphabetically with how many Designs use each", () => {
    const dress = listCategories(database).find((category) => category.name === "Dress");
    if (!dress) throw new Error("the Dress seed should be listed");
    const knitwear = createCategory(database, { name: "Knitwear" });
    const spring = createCollection(database, { name: "Spring", year: 2027 });

    createStoredDesign(database, {
      name: "Silk slip dress",
      categoryId: dress.id,
      collectionId: spring.id,
    });
    createStoredDesign(database, { name: "Wool dress", categoryId: dress.id });
    createStoredDesign(database, { name: "Ribbed top", categoryId: knitwear.id });

    const rows = readTaxonomyManagement(database);

    expect(rows.categories.map((category) => category.name)).toEqual([
      "Blouse",
      "Dress",
      "Knitwear",
      "Other",
      "Outerwear",
      "Pants",
      "Skirt",
      "Two-piece set",
    ]);
    expect(rows.categories.find((category) => category.id === dress.id)?.usage).toBe(2);
    expect(rows.categories.find((category) => category.id === knitwear.id)?.usage).toBe(1);
    expect(rows.categories.find((category) => category.name === "Skirt")?.usage).toBe(0);
    expect(rows.collections).toEqual([{ id: spring.id, name: "Spring", year: 2027, usage: 1 }]);
  });

  test("does not count a trashed Design", () => {
    const knitwear = createCategory(database, { name: "Knitwear" });
    const design = createStoredDesign(database, { name: "Ribbed top", categoryId: knitwear.id });

    expect(usageOf("category", knitwear.id)).toBe(1);

    trashDesign(database, design.id);

    expect(usageOf("category", knitwear.id)).toBe(0);
  });

  test("counts a rejected Design", () => {
    const knitwear = createCategory(database, { name: "Knitwear" });
    const design = createStoredDesign(database, { name: "Ribbed top", categoryId: knitwear.id });

    changeStatus(database, design.id, {
      status: "rejected",
      reason: null,
      potentialImprovements: null,
    });

    expect(usageOf("category", knitwear.id)).toBe(1);
  });

  test("counts a Collection's Designs the same way", () => {
    const spring = createCollection(database, { name: "Spring", year: 2027 });
    const design = createStoredDesign(database, {
      name: "Silk slip dress",
      collectionId: spring.id,
    });

    expect(usageOf("collection", spring.id)).toBe(1);

    trashDesign(database, design.id);

    expect(usageOf("collection", spring.id)).toBe(0);
  });
});

describe("creating a name the list already knows", () => {
  let database: ReturnType<typeof createTempDatabase>["database"];
  let dispose: () => void;

  beforeEach(() => {
    ({ database, dispose } = createTempDatabase());
  });

  afterEach(() => {
    dispose();
  });

  test("a deleted Category's name restores its row instead of adding a second", () => {
    const removed = createCategory(database, { name: "Knitwear" });
    deleteCategory(database, removed.id, 100);

    const restored = createCategory(database, { name: "  Knitwear  " });

    expect(restored).toEqual(removed);
    expect(listCategories(database).filter((category) => category.name === "Knitwear")).toEqual([
      restored,
    ]);
  });

  test("a live Category's name is refused without writing, naming its label", () => {
    createCategory(database, { name: "Knitwear" });

    expect(() => createCategory(database, { name: " Knitwear " })).toThrow(
      "Knitwear is already in the list.",
    );
    expect(
      listCategories(database).filter((category) => category.name === "Knitwear"),
    ).toHaveLength(1);
  });
});
