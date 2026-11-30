import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { designEvents, designMaterials, designs, images } from "@/features/database";
import { createTempDatabase } from "@/features/database/testing";
import {
  changeStatus,
  createDesign,
  getDesign,
  getDesignDetail,
  writeDesign,
} from "@/features/designs";
import { listDesignEvents } from "@/features/history";
import { writeImages, type ImageStore } from "@/features/images";
import { createTempImageStore } from "@/features/images/testing";
import { listLibraryDesigns } from "@/features/library";
import { createMaterial } from "@/features/materials";
import { trashDesign } from "../lib/records";

/** Runs a seed create and returns its Design; a refusal fails the test. */
function createStoredDesign(...args: Parameters<typeof createDesign>) {
  const result = createDesign(...args);

  if (result.kind !== "stored") throw new Error(result.message);

  return result.design;
}

let database: ReturnType<typeof createTempDatabase>["database"];
let dispose: () => void;
let sourceDirectory: string;
let store: ImageStore;
let disposeStore: () => void;

beforeEach(() => {
  ({ database, dispose } = createTempDatabase());
  sourceDirectory = mkdtempSync(join(tmpdir(), "jbdc-trash-sources-"));
  ({ store, dispose: disposeStore } = createTempImageStore());
});

afterEach(() => {
  dispose();
  disposeStore();
  rmSync(sourceDirectory, { recursive: true, force: true });
});

function sourceFile(): string {
  const path = join(sourceDirectory, "sketch.jpg");

  writeFileSync(path, "sketch bytes");

  return path;
}

/**
 * One Design carrying every record Trash must leave alone: a Material use, one
 * History Event, and an Image. The Image write is last, so `updatedAt` is 40.
 */
async function designWithRecords() {
  const design = createStoredDesign(database, { name: "Wool coat" }, 10);
  const wool = createMaterial(database, { name: "Wool" });

  writeDesign(
    database,
    design.id,
    {
      uses: [{ kind: "add", input: { materialId: wool.id, colour: "Charcoal", role: "main" } }],
    },
    20,
  );
  changeStatus(database, design.id, { status: "approved" }, 30);
  await writeImages(
    database,
    store,
    design.id,
    { kind: "attach", images: [{ sourcePath: sourceFile(), kind: "sketch" }] },
    40,
  );

  return design;
}

/** The stored Design row, including the soft-deleted column its readers hide. */
function storedDesign(designId: string) {
  return database.db.select().from(designs).where(eq(designs.id, designId)).get();
}

describe("moving a Design to Trash", () => {
  test("sets the deleted time and leaves the updated time where it was", async () => {
    const design = await designWithRecords();

    expect(trashDesign(database, design.id, 50)).toMatchObject({
      id: design.id,
      deletedAt: 50,
      updatedAt: 40,
    });
    expect(getDesign(database, design.id)).toBeNull();
    expect(storedDesign(design.id)).toMatchObject({ deletedAt: 50, updatedAt: 40 });
  });

  test("leaves the Design out of the Library read", async () => {
    const design = await designWithRecords();
    const kept = createStoredDesign(database, { name: "Linen shirt" }, 60);

    trashDesign(database, design.id, 50);

    expect(listLibraryDesigns(database).map((row) => row.id)).toEqual([kept.id]);
  });

  test("leaves the Design out of the detail read", async () => {
    const design = await designWithRecords();

    trashDesign(database, design.id, 50);

    expect(getDesignDetail(database, design.id)).toBeNull();
  });

  test("writes no Event", async () => {
    const design = await designWithRecords();
    const before = listDesignEvents(database, design.id);

    trashDesign(database, design.id, 50);

    expect(listDesignEvents(database, design.id)).toEqual(before);
    expect(database.db.select().from(designEvents).all()).toHaveLength(before.length);
  });

  test("keeps the Design's History", async () => {
    const design = await designWithRecords();
    const before = listDesignEvents(database, design.id);

    trashDesign(database, design.id, 50);

    // The status change and the image change both survive the move.
    expect(before.map((event) => event.kind).sort()).toEqual(["image_change", "status_change"]);
    expect(listDesignEvents(database, design.id)).toEqual(before);
  });

  test("keeps the Design's Images", async () => {
    const design = await designWithRecords();
    const before = database.db.select().from(images).where(eq(images.designId, design.id)).all();

    trashDesign(database, design.id, 50);

    expect(before).toHaveLength(1);
    expect(database.db.select().from(images).where(eq(images.designId, design.id)).all()).toEqual(
      before,
    );
  });

  test("keeps the Design's Material uses", async () => {
    const design = await designWithRecords();
    const before = database.db
      .select()
      .from(designMaterials)
      .where(eq(designMaterials.designId, design.id))
      .all();

    trashDesign(database, design.id, 50);

    expect(before).toHaveLength(1);
    expect(
      database.db
        .select()
        .from(designMaterials)
        .where(eq(designMaterials.designId, design.id))
        .all(),
    ).toEqual(before);
  });

  test("answers null for an unknown or already trashed Design", async () => {
    const design = createStoredDesign(database, { name: "Wool coat" }, 10);

    expect(trashDesign(database, "design-gone", 50)).toBeNull();

    trashDesign(database, design.id, 50);

    // The first trash is the deletion time; a second write finds no live row.
    expect(trashDesign(database, design.id, 60)).toBeNull();
    expect(storedDesign(design.id)).toMatchObject({ deletedAt: 50 });
  });
});
