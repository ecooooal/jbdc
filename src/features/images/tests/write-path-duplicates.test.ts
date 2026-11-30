import { createDesign, getDesign } from "@/features/designs";
import { listDesignEvents } from "@/features/history";
import { writeImages } from "@/features/images";
import { listDesignImages, type ImageAttachResult } from "../lib/records";
import {
  createWoolCoat,
  database,
  setupWritePathFixtures,
  sourceFile,
  store,
  storedFiles,
} from "./write-path-fixtures";

/** Runs a seed create and returns its Design; a refusal fails the test. */
function createStoredDesign(...args: Parameters<typeof createDesign>) {
  const result = createDesign(...args);

  if (result.kind !== "stored") throw new Error(result.message);

  return result.design;
}

setupWritePathFixtures();

/** The only opening an attach can answer, raised so a test fails on any other. */
function storedAttach(result: ImageAttachResult): Extract<ImageAttachResult, { kind: "stored" }> {
  if (result.kind !== "stored") throw new Error(`The attach answered ${result.kind}.`);

  return result;
}

/** One file attached to the Design, the way a first pick stores it. */
async function firstPick(designId: string, sourcePath: string, now: number) {
  await writeImages(
    database,
    store,
    designId,
    { kind: "attach", images: [{ sourcePath, kind: "sketch" }] },
    now,
  );
}

describe("attaching a file the Design already has", () => {
  test("stores no second row and answers one skipped file", async () => {
    const designId = createWoolCoat(500);
    const sourcePath = sourceFile("sketch.jpg", "shared bytes");

    await firstPick(designId, sourcePath, 1000);
    const [found] = listDesignImages(database, designId);

    const result = storedAttach(
      await writeImages(
        database,
        store,
        designId,
        { kind: "attach", images: [{ sourcePath, kind: "final" }] },
        2000,
      ),
    );

    // The rule answers what it stored and how many files it skipped; there is
    // no new ending for a repeat.
    expect(result.skipped).toBe(1);
    expect(result.event).toBeNull();
    expect(result.images).toEqual([found]);
    expect(listDesignImages(database, designId)).toEqual([found]);
    expect(storedFiles()).toEqual([`${found.contentHash}.jpg`]);
  });

  test("records no Event and moves no updated time when every file is a repeat", async () => {
    const designId = createWoolCoat(500);
    const sourcePath = sourceFile("sketch.jpg", "shared bytes");

    await firstPick(designId, sourcePath, 1000);
    await writeImages(
      database,
      store,
      designId,
      { kind: "attach", images: [{ sourcePath, kind: "final" }] },
      2000,
    );

    expect(listDesignEvents(database, designId)).toHaveLength(1);
    expect(getDesign(database, designId)?.updatedAt).toBe(1000);
  });

  test("skips a file already in another stage; reclassifying is the fix", async () => {
    const designId = createWoolCoat();
    const sourcePath = sourceFile("sketch.jpg", "shared bytes");

    await firstPick(designId, sourcePath, 1000);
    const result = storedAttach(
      await writeImages(
        database,
        store,
        designId,
        { kind: "attach", images: [{ sourcePath, kind: "final" }] },
        2000,
      ),
    );

    expect(result.skipped).toBe(1);
    expect(listDesignImages(database, designId).map((image) => image.kind)).toEqual(["sketch"]);
  });

  test("skips the same bytes under another extension", async () => {
    const designId = createWoolCoat();
    const jpeg = sourceFile("a.jpg", "the same bytes");
    const png = sourceFile("a.png", "the same bytes");

    await firstPick(designId, jpeg, 1000);
    const result = storedAttach(
      await writeImages(
        database,
        store,
        designId,
        { kind: "attach", images: [{ sourcePath: png, kind: "final" }] },
        2000,
      ),
    );

    const [found] = listDesignImages(database, designId);

    expect(result.skipped).toBe(1);
    expect(found.extension).toBe("jpg");
    // The skipped pick copied no file the Design keeps: the sibling extension's
    // copy is released, because no row references that key.
    expect(storedFiles()).toEqual([`${found.contentHash}.jpg`]);
  });

  test("stores one row for two picks of one file in one attach and keeps the first kind", async () => {
    const designId = createWoolCoat();
    const sourcePath = sourceFile("pair.jpg", "pair bytes");

    const result = storedAttach(
      await writeImages(
        database,
        store,
        designId,
        {
          kind: "attach",
          images: [
            { sourcePath, kind: "sketch" },
            { sourcePath, kind: "final" },
          ],
        },
        1000,
      ),
    );

    expect(result.skipped).toBe(1);
    expect(listDesignImages(database, designId).map((image) => image.kind)).toEqual(["sketch"]);
    expect(storedFiles()).toHaveLength(1);
  });
});

describe("a partial attach", () => {
  test("stores only the new files and answers the number skipped", async () => {
    const designId = createWoolCoat();
    const repeated = sourceFile("repeated.jpg", "repeated bytes");
    const fresh = sourceFile("fresh.jpg", "fresh bytes");

    await firstPick(designId, repeated, 1000);
    const result = storedAttach(
      await writeImages(
        database,
        store,
        designId,
        {
          kind: "attach",
          images: [
            { sourcePath: repeated, kind: "inspiration" },
            { sourcePath: fresh, kind: "prototype" },
          ],
        },
        2000,
      ),
    );

    expect(result.skipped).toBe(1);
    expect(result.images.map((image) => image.kind)).toEqual(["sketch", "prototype"]);
    expect(new Set(result.images.map((image) => image.contentHash)).size).toBe(2);
    expect(storedFiles()).toHaveLength(2);
  });

  test("records one Event naming only the Images it stored", async () => {
    const designId = createWoolCoat();
    const repeated = sourceFile("repeated.jpg", "repeated bytes");
    const fresh = sourceFile("fresh.jpg", "fresh bytes");

    await firstPick(designId, repeated, 1000);
    await writeImages(
      database,
      store,
      designId,
      {
        kind: "attach",
        images: [
          { sourcePath: repeated, kind: "inspiration" },
          { sourcePath: fresh, kind: "prototype" },
        ],
      },
      2000,
    );

    const events = listDesignEvents(database, designId);
    const stored = listDesignImages(database, designId).find((image) => image.kind === "prototype");

    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      kind: "image_change",
      createdAt: 2000,
      diff: {
        images: {
          attached: [
            {
              id: stored?.id,
              kind: "prototype",
              contentHash: stored?.contentHash,
              extension: "jpg",
            },
          ],
        },
      },
    });
  });
});

test("another Design may attach the same file", async () => {
  const firstDesign = createWoolCoat();
  const secondDesign = createStoredDesign(database, { name: "Silk slip" }, 500).id;
  const sourcePath = sourceFile("shared.jpg", "shared bytes");

  await firstPick(firstDesign, sourcePath, 1000);
  const result = storedAttach(
    await writeImages(
      database,
      store,
      secondDesign,
      { kind: "attach", images: [{ sourcePath, kind: "final" }] },
      1100,
    ),
  );

  expect(result.skipped).toBe(0);
  expect(listDesignImages(database, firstDesign)).toHaveLength(1);
  expect(listDesignImages(database, secondDesign)).toHaveLength(1);
  expect(listDesignEvents(database, secondDesign)).toHaveLength(1);
});
