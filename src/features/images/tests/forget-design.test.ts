/**
 * Images' part of the disposal protocol, driven through the package entry the
 * purge consumes: one Design's Image rows and their notes go, every other
 * Design's stay, and each stored file is answered once.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { imageNotes, images, type ImageKind } from "@/features/database";
import { createTempDatabase } from "@/features/database/testing";
import { createDesign } from "@/features/designs";
import { forgetDesign, writeImages, type ImageStore } from "@/features/images";
import { createTempImageStore } from "@/features/images/testing";

/** Runs a seed create and returns its Design; a refusal fails the test. */
function createStoredDesign(...args: Parameters<typeof createDesign>) {
  const result = createDesign(...args);

  if (result.kind !== "stored") throw new Error(result.message);

  return result.design;
}

let database: ReturnType<typeof createTempDatabase>["database"];
let dispose: () => void;
let store: ImageStore;
let disposeStore: () => void;
let sourceDirectory: string;

beforeEach(() => {
  ({ database, dispose } = createTempDatabase());
  sourceDirectory = mkdtempSync(join(tmpdir(), "jbdc-forget-sources-"));
  ({ store, dispose: disposeStore } = createTempImageStore());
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

/** Attaches one file through the one write path and answers the Image row. */
async function attach(designId: string, sourcePath: string, kind: ImageKind, now: number) {
  const result = await writeImages(
    database,
    store,
    designId,
    { kind: "attach", images: [{ sourcePath, kind }] },
    now,
  );

  if (result.kind !== "stored" || result.images.length !== 1) {
    throw new Error(`The fixture's attach answered ${result.kind}.`);
  }

  return result.images[0];
}

/** The Image rows one Design holds, as the table stores them. */
function storedImages(designId: string) {
  return database.db.select().from(images).where(eq(images.designId, designId)).all();
}

/** The notes one Design's Images hold. */
function storedNotes(designId: string) {
  return database.db
    .select()
    .from(imageNotes)
    .innerJoin(images, eq(images.id, imageNotes.imageId))
    .where(eq(images.designId, designId))
    .all();
}

describe("Images forgetting one Design", () => {
  test("deletes the Design's Image rows", async () => {
    const design = createStoredDesign(database, { name: "Wool coat" }, 10);

    await attach(design.id, sourceFile("sketch.jpg", "sketch bytes"), "sketch", 20);

    expect(storedImages(design.id)).toHaveLength(1);

    database.transaction((tx) => forgetDesign(tx, design.id));

    expect(storedImages(design.id)).toEqual([]);
  });

  test("deletes an Image's notes with the Image", async () => {
    const design = createStoredDesign(database, { name: "Wool coat" }, 10);
    const image = await attach(design.id, sourceFile("sketch.jpg", "sketch bytes"), "sketch", 20);

    await writeImages(
      database,
      store,
      design.id,
      { kind: "add-note", imageId: image.id, text: "Wool first." },
      30,
    );

    expect(database.db.select().from(imageNotes).all()).toHaveLength(1);

    database.transaction((tx) => forgetDesign(tx, design.id));

    expect(database.db.select().from(imageNotes).all()).toEqual([]);
  });

  test("leaves every other Design's Images and their notes", async () => {
    const design = createStoredDesign(database, { name: "Wool coat" }, 10);
    await attach(design.id, sourceFile("sketch.jpg", "sketch bytes"), "sketch", 20);

    const other = createStoredDesign(database, { name: "Linen shirt" }, 30);
    const otherImage = await attach(other.id, sourceFile("final.jpg", "final bytes"), "final", 40);

    await writeImages(
      database,
      store,
      other.id,
      { kind: "add-note", imageId: otherImage.id, text: "Linen first." },
      50,
    );

    database.transaction((tx) => forgetDesign(tx, design.id));

    expect(storedImages(other.id)).toEqual([otherImage]);
    expect(storedNotes(other.id)).toHaveLength(1);
  });

  test("answers each stored file once", async () => {
    const design = createStoredDesign(database, { name: "Wool coat" }, 10);
    const image = await attach(design.id, sourceFile("sketch.jpg", "sketch bytes"), "sketch", 20);

    // An old catalog may hold two rows for the same bytes; the duplicate rule
    // leaves them to the Owner, and the forget answers the file once so the
    // purge releases it once.
    database.db
      .insert(images)
      .values({ ...image, id: "image-legacy-copy" })
      .run();

    const files = database.transaction((tx) => forgetDesign(tx, design.id));

    expect(files).toEqual([{ contentHash: image.contentHash, extension: image.extension }]);
  });
});
