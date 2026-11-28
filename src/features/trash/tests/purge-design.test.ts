import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { designEvents, designMaterials, designs, imageNotes, images } from "@/features/database";
import { createTempDatabase } from "@/features/database/testing";
import { changeStatus, createDesign, getDesignDetail, writeDesign } from "@/features/designs";
import { listDesignEvents } from "@/features/history";
import { writeImages, type ImageStore } from "@/features/images";
import { createTempImageStore } from "@/features/images/testing";
import { createMaterial } from "@/features/materials";
import { purgeDesign, trashDesign } from "../lib/records";

let database: ReturnType<typeof createTempDatabase>["database"];
let dispose: () => void;
let store: ImageStore;
let storeDirectory: string;
let disposeStore: () => void;
let sourceDirectory: string;

beforeEach(() => {
  ({ database, dispose } = createTempDatabase());
  sourceDirectory = mkdtempSync(join(tmpdir(), "jbdc-purge-sources-"));
  ({ store, directory: storeDirectory, dispose: disposeStore } = createTempImageStore());
});

afterEach(() => {
  dispose();
  disposeStore();
  rmSync(sourceDirectory, { recursive: true, force: true });
});

/** A source file on disk, the way a picked image arrives. */
function sourceFile(name: string, contents: string): string {
  const path = join(sourceDirectory, name);

  writeFileSync(path, contents);

  return path;
}

/** The names of the files the store holds. */
function storedFiles(): string[] {
  return readdirSync(storeDirectory);
}

/**
 * One Design carrying everything a purge must destroy: a Material use, two
 * Events, one Image, and one note on that Image. It is in Trash when returned.
 */
async function trashedDesignWithRecords(name = "Wool coat", now = 10) {
  const design = createDesign(database, { name }, now);
  const wool = createMaterial(database, { name: "Wool" });

  writeDesign(
    database,
    design.id,
    {
      uses: [{ kind: "add", input: { materialId: wool.id, colour: "Charcoal", role: "main" } }],
    },
    now + 10,
  );
  changeStatus(database, design.id, { status: "approved" }, now + 20);

  const attached = await writeImages(
    database,
    store,
    design.id,
    {
      kind: "attach",
      images: [{ sourcePath: sourceFile("sketch.jpg", "sketch bytes"), kind: "sketch" }],
    },
    now + 30,
  );

  if (attached.kind !== "stored") throw new Error("the fixture's attach should store");

  await writeImages(
    database,
    store,
    design.id,
    { kind: "add-note", imageId: attached.images[0].id, text: "Wool first." },
    now + 40,
  );

  trashDesign(database, design.id, now + 50);

  return design;
}

/** A store that copies for real and always refuses to release a file. */
function storeThatCannotRelease(): ImageStore {
  return {
    copy: (sourcePath) => store.copy(sourcePath),
    remove: () => {
      throw new Error("the store refused to release the file");
    },
    uri: (file) => store.uri(file),
  };
}

describe("purging a trashed Design", () => {
  test("deletes the Design row", async () => {
    const design = await trashedDesignWithRecords();

    expect(purgeDesign(database, design.id, store)).toEqual({ kind: "purged" });

    expect(
      database.db.select({ id: designs.id }).from(designs).where(eq(designs.id, design.id)).get(),
    ).toBeUndefined();
    expect(getDesignDetail(database, design.id)).toBeNull();
  });

  test("deletes the Design's Material uses", async () => {
    const design = await trashedDesignWithRecords();

    purgeDesign(database, design.id, store);

    expect(
      database.db
        .select()
        .from(designMaterials)
        .where(eq(designMaterials.designId, design.id))
        .all(),
    ).toEqual([]);
  });

  test("deletes the Design's Events", async () => {
    const design = await trashedDesignWithRecords();

    expect(listDesignEvents(database, design.id).length).toBeGreaterThan(0);

    purgeDesign(database, design.id, store);

    expect(listDesignEvents(database, design.id)).toEqual([]);
    expect(
      database.db.select().from(designEvents).where(eq(designEvents.designId, design.id)).all(),
    ).toEqual([]);
  });

  test("deletes the Design's Images", async () => {
    const design = await trashedDesignWithRecords();

    expect(
      database.db.select().from(images).where(eq(images.designId, design.id)).all(),
    ).toHaveLength(1);

    purgeDesign(database, design.id, store);

    expect(database.db.select().from(images).where(eq(images.designId, design.id)).all()).toEqual(
      [],
    );
  });

  test("deletes an Image's notes with the Image", async () => {
    const design = await trashedDesignWithRecords();

    expect(database.db.select().from(imageNotes).all()).toHaveLength(1);

    purgeDesign(database, design.id, store);

    expect(database.db.select().from(imageNotes).all()).toEqual([]);
  });

  test("releases an image file no other Design references", async () => {
    const design = await trashedDesignWithRecords();

    expect(storedFiles()).toHaveLength(1);

    purgeDesign(database, design.id, store);

    expect(storedFiles()).toEqual([]);
  });

  test("keeps an image file another Design references", async () => {
    const design = await trashedDesignWithRecords();
    const other = createDesign(database, { name: "Linen shirt" }, 200);

    await writeImages(
      database,
      store,
      other.id,
      {
        kind: "attach",
        images: [{ sourcePath: sourceFile("copy.jpg", "sketch bytes"), kind: "sketch" }],
      },
      210,
    );
    trashDesign(database, other.id, 220);

    expect(storedFiles()).toHaveLength(1);

    purgeDesign(database, design.id, store);

    // The other Design's Image row still holds the same bytes and extension.
    expect(storedFiles()).toHaveLength(1);

    purgeDesign(database, other.id, store);

    expect(storedFiles()).toEqual([]);
  });

  test("refuses a Design outside Trash", async () => {
    const design = createDesign(database, { name: "Wool coat" }, 10);

    await writeImages(
      database,
      store,
      design.id,
      {
        kind: "attach",
        images: [{ sourcePath: sourceFile("sketch.jpg", "sketch bytes"), kind: "sketch" }],
      },
      20,
    );

    expect(purgeDesign(database, design.id, store)).toEqual({ kind: "not-trashed" });
    expect(getDesignDetail(database, design.id)).not.toBeNull();
    expect(
      database.db.select().from(images).where(eq(images.designId, design.id)).all(),
    ).toHaveLength(1);
    expect(storedFiles()).toHaveLength(1);
  });

  test("reports a missing Design", () => {
    expect(purgeDesign(database, "design-gone", store)).toEqual({ kind: "design-missing" });
  });

  test("writes no Event", async () => {
    const design = await trashedDesignWithRecords();
    const survivor = createDesign(database, { name: "Linen shirt" }, 200);

    changeStatus(database, survivor.id, { status: "approved" }, 210);

    const before = database.db
      .select({ id: designEvents.id, designId: designEvents.designId })
      .from(designEvents)
      .all();

    purgeDesign(database, design.id, store);

    expect(
      database.db
        .select({ id: designEvents.id, designId: designEvents.designId })
        .from(designEvents)
        .all(),
    ).toEqual(before.filter((event) => event.designId !== design.id));
  });

  test("a store that cannot release still purges and leaks the file", async () => {
    const design = await trashedDesignWithRecords();
    const refusing = storeThatCannotRelease();

    expect(purgeDesign(database, design.id, refusing)).toEqual({ kind: "purged" });
    expect(getDesignDetail(database, design.id)).toBeNull();
    expect(storedFiles()).toHaveLength(1);
  });

  test("a missing store still purges and leaks the file", async () => {
    const design = await trashedDesignWithRecords();

    expect(purgeDesign(database, design.id, null)).toEqual({ kind: "purged" });
    expect(getDesignDetail(database, design.id)).toBeNull();
    expect(storedFiles()).toHaveLength(1);
  });
});
