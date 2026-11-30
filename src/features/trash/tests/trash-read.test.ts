import { eq } from "drizzle-orm";
import { categories, collections, designs } from "@/features/database";
import { createTempDatabase } from "@/features/database/testing";
import { expectLiveReadReruns } from "@/features/database/testing-live";
import { createDesign } from "@/features/designs";
import { createCategory, createCollection, deleteCategory } from "@/features/taxonomy";
import { listTrashedDesigns, trashDesign, trashedDesignsRead } from "../lib/records";

/** Runs a seed create and returns its Design; a refusal fails the test. */
function createStoredDesign(...args: Parameters<typeof createDesign>) {
  const result = createDesign(...args);

  if (result.kind !== "stored") throw new Error(result.message);

  return result.design;
}

let database: ReturnType<typeof createTempDatabase>["database"];
let dispose: () => void;

beforeEach(() => {
  ({ database, dispose } = createTempDatabase());
});

afterEach(() => {
  dispose();
});

/** One Design moved to Trash at a known time. */
function trashed(name: string, deletedAt: number, now = 10) {
  const design = createStoredDesign(database, { name }, now);

  trashDesign(database, design.id, deletedAt);

  return design;
}

describe("the Trash read", () => {
  test("returns only trashed Designs", () => {
    const live = createStoredDesign(database, { name: "Wool coat" }, 10);
    const removed = trashed("Linen shirt", 20);

    expect(listTrashedDesigns(database).map((row) => row.id)).toEqual([removed.id]);
    expect(listTrashedDesigns(database).map((row) => row.id)).not.toContain(live.id);
  });

  test("lists the newest trashed Design first", () => {
    trashed("First coat", 100);
    trashed("Third dress", 300);
    trashed("Second skirt", 200);

    expect(listTrashedDesigns(database).map((row) => row.name)).toEqual([
      "Third dress",
      "Second skirt",
      "First coat",
    ]);
  });

  test("carries the Category name", () => {
    const category = createCategory(database, { name: "Knitwear" });
    const design = createStoredDesign(database, { name: "Wool coat", categoryId: category.id }, 10);

    trashDesign(database, design.id, 20);

    expect(listTrashedDesigns(database)).toEqual([
      {
        id: design.id,
        name: "Wool coat",
        category: "Knitwear",
        collection: null,
        deletedAt: 20,
      },
    ]);
  });

  test("carries the Collection label", () => {
    const collection = createCollection(database, { name: "Spring", year: 2027 });
    const design = createStoredDesign(
      database,
      { name: "Wool coat", collectionId: collection.id },
      10,
    );

    trashDesign(database, design.id, 20);

    expect(listTrashedDesigns(database)[0]).toMatchObject({ collection: "Spring (2027)" });
  });

  test("keeps resolving a removed Category's name", () => {
    const category = createCategory(database, { name: "Knitwear" });
    const design = createStoredDesign(database, { name: "Wool coat", categoryId: category.id }, 10);

    deleteCategory(database, category.id, 15);
    trashDesign(database, design.id, 20);

    expect(listTrashedDesigns(database)[0]).toMatchObject({ category: "Knitwear" });
  });

  test("is empty when no Design is in Trash", () => {
    createStoredDesign(database, { name: "Wool coat" }, 10);

    expect(listTrashedDesigns(database)).toEqual([]);
  });
});

describe("the Trash live read", () => {
  test("re-runs on designs", async () => {
    await expectLiveReadReruns(trashedDesignsRead, designs, database, (db) => {
      const design = createStoredDesign(db, { name: "Wool coat" }, 10);

      trashDesign(db, design.id, 20);
    });
  });

  test("re-runs on categories", async () => {
    await expectLiveReadReruns(trashedDesignsRead, categories, database, (db) => {
      const category = createCategory(db, { name: "Knitwear" });

      deleteCategory(db, category.id, 20);
    });
  });

  test("re-runs on collections", async () => {
    await expectLiveReadReruns(trashedDesignsRead, collections, database, (db) => {
      const collection = createCollection(db, { name: "Spring", year: 2027 });

      db.db
        .update(collections)
        .set({ name: "Autumn" })
        .where(eq(collections.id, collection.id))
        .run();
    });
  });

  test("declares the empty rows before the first read", () => {
    expect(trashedDesignsRead.empty).toEqual({ designs: [] });
  });

  test("reads the same rows once", () => {
    const design = trashed("Wool coat", 20);

    const row = listTrashedDesigns(database)[0];

    expect(trashedDesignsRead.read(database)).toEqual({ designs: [row] });
    expect(row.id).toBe(design.id);
  });
});
