import { eq } from "drizzle-orm";
import { designEvents, designs } from "@/features/database";
import { createTempDatabase } from "@/features/database/testing";
import { changeStatus, createDesign } from "@/features/designs";
import { listDesignEvents } from "@/features/history";
import { listLibraryDesigns } from "@/features/library";
import { restoreDesign, trashDesign } from "../lib/records";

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

/** The stored Design row, including the soft-deleted column its readers hide. */
function storedDesign(designId: string) {
  return database.db.select().from(designs).where(eq(designs.id, designId)).get();
}

describe("restoring a Design", () => {
  test("clears the deleted time", () => {
    const design = createStoredDesign(database, { name: "Wool coat" }, 10);

    trashDesign(database, design.id, 50);

    expect(restoreDesign(database, design.id, 70)).toMatchObject({
      kind: "stored",
      design: {
        id: design.id,
        deletedAt: null,
        updatedAt: 70,
      },
    });
    expect(storedDesign(design.id)).toMatchObject({ deletedAt: null, updatedAt: 70 });
  });

  test("bumps the updated time", () => {
    const design = createStoredDesign(database, { name: "Wool coat" }, 10);

    trashDesign(database, design.id, 50);
    restoreDesign(database, design.id, 70);

    expect(storedDesign(design.id)?.updatedAt).toBe(70);
  });

  test("returns the Design to the top of the Library", () => {
    const coat = createStoredDesign(database, { name: "Wool coat" }, 10);
    const dress = createStoredDesign(database, { name: "Linen dress" }, 20);

    trashDesign(database, coat.id, 50);
    restoreDesign(database, coat.id, 70);

    expect(listLibraryDesigns(database).map((row) => row.id)).toEqual([coat.id, dress.id]);
  });

  test("writes no Event", () => {
    const design = createStoredDesign(database, { name: "Wool coat" }, 10);

    changeStatus(database, design.id, { status: "approved" }, 20);
    trashDesign(database, design.id, 50);

    const before = listDesignEvents(database, design.id);

    restoreDesign(database, design.id, 70);

    expect(listDesignEvents(database, design.id)).toEqual(before);
    expect(database.db.select({ id: designEvents.id }).from(designEvents).all()).toEqual(
      before.map(({ id }) => ({ id })),
    );
  });

  test("answers design-missing for an unknown Design or one that is not in Trash", () => {
    const live = createStoredDesign(database, { name: "Wool coat" }, 10);

    expect(restoreDesign(database, "design-gone", 70)).toEqual({ kind: "design-missing" });
    expect(restoreDesign(database, live.id, 70)).toEqual({ kind: "design-missing" });
    expect(storedDesign(live.id)).toMatchObject({ deletedAt: null, updatedAt: 10 });
  });
});
