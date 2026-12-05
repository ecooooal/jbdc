import { getDesign } from "@/features/designs";
import { createStoredDesign } from "@/features/designs/testing";
import { listDesignEvents } from "@/features/history";
import { writeImages } from "@/features/images";
import { coverOf } from "../lib/images";
import { listDesignImages, reclassifyImage, type ImageReclassifyResult } from "../lib/records";
import {
  createWoolCoat,
  database,
  setupWritePathFixtures,
  sourceFile,
  store,
} from "./write-path-fixtures";

setupWritePathFixtures();

/** Attaches one sketch Image, the Image the pills reclassify. */
async function attachedSketch(designId: string, now = 1000) {
  await writeImages(
    database,
    store,
    designId,
    {
      kind: "attach",
      images: [{ sourcePath: sourceFile("sketch.jpg", "sketch"), kind: "sketch" }],
    },
    now,
  );

  return listDesignImages(database, designId)[0];
}

describe("reclassifying an image", () => {
  test("changes the Cover with no other act", async () => {
    const designId = createWoolCoat();
    const image = await attachedSketch(designId);

    expect(coverOf(listDesignImages(database, designId))).toMatchObject({ kind: "sketch" });

    await reclassifyImage(database, designId, { imageId: image.id, to: "final" }, 2000);

    expect(coverOf(listDesignImages(database, designId))).toMatchObject({
      id: image.id,
      kind: "final",
    });
  });

  test("stores the Image's new kind without recording an Event", async () => {
    const designId = createWoolCoat();
    const image = await attachedSketch(designId);
    const eventsBefore = listDesignEvents(database, designId);

    const result: ImageReclassifyResult = await reclassifyImage(
      database,
      designId,
      { imageId: image.id, to: "prototype" },
      2000,
    );

    expect(result).toEqual({
      kind: "stored",
      images: [{ ...image, kind: "prototype" }],
    });
    // The ending names no Event: the image detail records the visit's one net
    // reclassification when it closes (#119).
    expect(result).not.toHaveProperty("event");
    expect(listDesignImages(database, designId)).toEqual([{ ...image, kind: "prototype" }]);
    expect(getDesign(database, designId)?.updatedAt).toBe(2000);
    expect(listDesignEvents(database, designId)).toEqual(eventsBefore);
  });

  test("to the kind it already has stores nothing and records nothing", async () => {
    const designId = createWoolCoat();
    const image = await attachedSketch(designId);

    const result: ImageReclassifyResult = await reclassifyImage(
      database,
      designId,
      { imageId: image.id, to: "sketch" },
      2000,
    );

    expect(result).toEqual({ kind: "stored", images: [image] });
    expect(listDesignEvents(database, designId)).toHaveLength(1);
    expect(getDesign(database, designId)?.updatedAt).toBe(1000);
  });

  test("a kind outside the four is refused", async () => {
    const designId = createWoolCoat();
    const image = await attachedSketch(designId);

    expect(
      await reclassifyImage(
        database,
        designId,
        { imageId: image.id, to: "material" as never },
        2000,
      ),
    ).toEqual({
      kind: "refused",
      field: "kind",
      message: "An image needs one of the four kinds.",
    });
    expect(listDesignImages(database, designId)).toEqual([image]);
    expect(getDesign(database, designId)?.updatedAt).toBe(1000);
  });

  test("an image the design does not have answers image-missing", async () => {
    const designId = createWoolCoat();

    expect(
      await reclassifyImage(database, designId, { imageId: "ghost", to: "final" }, 1000),
    ).toEqual({ kind: "image-missing", imageId: "ghost" });
  });

  test("an image is reached only through the design it belongs to", async () => {
    const firstDesign = createWoolCoat();
    const secondDesign = createStoredDesign(database, { name: "Silk slip" }, 500).id;
    const image = await attachedSketch(firstDesign);

    expect(
      await reclassifyImage(database, secondDesign, { imageId: image.id, to: "final" }, 2000),
    ).toEqual({ kind: "image-missing", imageId: image.id });
    expect(listDesignImages(database, firstDesign)).toEqual([image]);
  });

  test("a write against a design that is gone answers design-missing", async () => {
    const image = await attachedSketch(createWoolCoat());

    expect(
      await reclassifyImage(database, "no-such-design", { imageId: image.id, to: "final" }, 2000),
    ).toEqual({ kind: "design-missing" });
  });
});
