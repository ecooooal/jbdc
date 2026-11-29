import { listDesignEvents } from "@/features/history";
import { listDesignImages, recordImageReclassification, writeImages } from "../lib/records";
import {
  createWoolCoat,
  database,
  setupWritePathFixtures,
  sourceFile,
  store,
} from "./write-path-fixtures";

setupWritePathFixtures();

/** Attaches one sketch Image and reclassifies it to prototype, as the pills do. */
async function reclassifiedSketch(designId: string) {
  await writeImages(
    database,
    store,
    designId,
    {
      kind: "attach",
      images: [{ sourcePath: sourceFile("sketch.jpg", "sketch bytes"), kind: "sketch" }],
    },
    1000,
  );

  const [opened] = listDesignImages(database, designId);

  await writeImages(
    database,
    store,
    designId,
    { kind: "reclassify", imageId: opened.id, to: "prototype" },
    2000,
  );

  const [closed] = listDesignImages(database, designId);

  return { opened, closed };
}

describe("recording a closed image detail's reclassification", () => {
  test("appends one image_change with both Images at the close's time", async () => {
    const designId = createWoolCoat();
    const { opened, closed } = await reclassifiedSketch(designId);

    const event = recordImageReclassification(
      database,
      designId,
      { before: opened, after: closed },
      3000,
    );

    expect(event).toMatchObject({ kind: "image_change", createdAt: 3000 });
    expect(listDesignEvents(database, designId).map((stored) => stored.kind)).toEqual([
      "image_change",
      "image_change",
    ]);
    expect(listDesignEvents(database, designId)[0]).toMatchObject({
      kind: "image_change",
      createdAt: 3000,
      diff: {
        images: {
          reclassified: [
            {
              from: {
                id: opened.id,
                kind: "sketch",
                contentHash: opened.contentHash,
                extension: "jpg",
              },
              to: {
                id: closed.id,
                kind: "prototype",
                contentHash: closed.contentHash,
                extension: "jpg",
              },
            },
          ],
        },
      },
    });
  });

  test("records nothing when the close ends on the kind it opened with", async () => {
    const designId = createWoolCoat();

    await writeImages(
      database,
      store,
      designId,
      {
        kind: "attach",
        images: [{ sourcePath: sourceFile("sketch.jpg", "sketch bytes"), kind: "sketch" }],
      },
      1000,
    );

    const [image] = listDesignImages(database, designId);
    const events = listDesignEvents(database, designId);

    expect(
      recordImageReclassification(database, designId, { before: image, after: image }, 3000),
    ).toBeNull();
    expect(listDesignEvents(database, designId)).toEqual(events);
  });

  test("records nothing when the Image is gone by the close", async () => {
    const designId = createWoolCoat();

    await writeImages(
      database,
      store,
      designId,
      {
        kind: "attach",
        images: [{ sourcePath: sourceFile("sketch.jpg", "sketch bytes"), kind: "sketch" }],
      },
      1000,
    );

    const [image] = listDesignImages(database, designId);

    await writeImages(database, store, designId, { kind: "remove", imageId: image.id }, 2000);

    const events = listDesignEvents(database, designId);

    expect(
      recordImageReclassification(
        database,
        designId,
        { before: image, after: { ...image, kind: "final" } },
        3000,
      ),
    ).toBeNull();
    expect(listDesignEvents(database, designId)).toEqual(events);
  });
});
