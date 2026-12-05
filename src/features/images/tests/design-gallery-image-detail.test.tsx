import { eq } from "drizzle-orm";
import { act, screen, userEvent } from "@testing-library/react-native";
import { designs } from "@/features/database";
import { listDesignEvents } from "@/features/history";
import { listDesignImageNotes } from "../lib/note-records";
import { listDesignImages } from "../lib/records";
import {
  addNote,
  attach,
  database,
  galleryDesign,
  live,
  renderGallery,
  setupDesignGalleryFixtures,
} from "./design-gallery-fixtures";

setupDesignGalleryFixtures();

/** A stage tab by its stage name; its accessible name carries the image count. */
function stageTab(label: string) {
  return screen.getByRole("tab", { name: new RegExp(`^${label},`) });
}

/** Opens the image detail on the pager's current image. */
async function openImageDetail(name: string) {
  await userEvent.press(screen.getByRole("button", { name }));
}

/** The reclassification Events one Design's History holds, newest first. */
function reclassifications(designId: string) {
  return listDesignEvents(database, designId).filter(
    (event) => (event.diff?.images?.reclassified?.length ?? 0) > 0,
  );
}

test("tapping the pager's image opens the image detail", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "sketch bytes", 1000);
  await renderGallery(design.id);
  await openImageDetail("Open Sketch image 1 of 1");

  expect(screen.getByLabelText("Image detail")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Close image detail" })).toBeTruthy();
});

test("the image detail offers one pill per kind", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "sketch bytes", 1000);
  await renderGallery(design.id);
  await openImageDetail("Open Sketch image 1 of 1");

  for (const label of ["Inspiration", "Sketch", "Prototype", "Final"]) {
    expect(screen.getByRole("button", { name: `Classify as ${label}` })).toBeTruthy();
  }
});

test("reclassifying a non-Cover image in the image detail changes the Cover on return", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "sketch bytes", 1000);
  await attach(design.id, "prototype", "prototype bytes", 2000);
  await renderGallery(design.id);

  // The newer image of the higher kind is the Cover, so the sketch is the one
  // the owner has to reach for.
  expect(screen.getByRole("button", { name: "Open Prototype image 2 of 2" })).toBeTruthy();

  await userEvent.press(stageTab("Sketch"));
  await openImageDetail("Open Sketch image 1 of 2");
  await userEvent.press(screen.getByRole("button", { name: "Classify as Final" }));
  await act(async () => {});
  await act(async () => live.notify("images"));
  await userEvent.press(screen.getByRole("button", { name: "Close image detail" }));

  expect(listDesignImages(database, design.id).map((image) => image.kind)).toEqual([
    "final",
    "prototype",
  ]);
  expect(screen.getByRole("button", { name: "Open Final image 2 of 2" })).toBeTruthy();
});

test("two pill presses then a close write one image_change", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "sketch bytes", 1000);
  await renderGallery(design.id);
  await openImageDetail("Open Sketch image 1 of 1");

  await userEvent.press(screen.getByRole("button", { name: "Classify as Final" }));
  await act(async () => {});
  await act(async () => live.notify("images"));
  await userEvent.press(screen.getByRole("button", { name: "Classify as Prototype" }));
  await act(async () => {});
  await act(async () => live.notify("images"));

  await userEvent.press(screen.getByRole("button", { name: "Close image detail" }));

  const recorded = reclassifications(design.id);

  expect(listDesignEvents(database, design.id)).toHaveLength(2);
  expect(recorded).toHaveLength(1);
  expect(recorded[0]).toMatchObject({
    kind: "image_change",
    diff: {
      images: {
        reclassified: [{ from: { kind: "sketch" }, to: { kind: "prototype" } }],
      },
    },
  });
});

test("a close on the opening kind writes no image_change", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "sketch bytes", 1000);
  await renderGallery(design.id);
  await openImageDetail("Open Sketch image 1 of 1");

  await userEvent.press(screen.getByRole("button", { name: "Close image detail" }));

  expect(reclassifications(design.id)).toEqual([]);
  expect(listDesignEvents(database, design.id)).toHaveLength(1);
});

test("unmounting the gallery while the detail is open writes one image_change", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "sketch bytes", 1000);
  const view = await renderGallery(design.id);
  await openImageDetail("Open Sketch image 1 of 1");

  await userEvent.press(screen.getByRole("button", { name: "Classify as Final" }));
  await act(async () => {});
  await act(async () => live.notify("images"));

  await view.unmount();

  const recorded = reclassifications(design.id);

  expect(recorded).toHaveLength(1);
  expect(recorded[0]).toMatchObject({
    kind: "image_change",
    diff: {
      images: {
        reclassified: [{ from: { kind: "sketch" }, to: { kind: "final" } }],
      },
    },
  });
});

test("Remove asks once before deleting the image and its notes", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "sketch bytes", 1000);
  await addNote(design.id, "First pass was fitted.", 2000);
  await renderGallery(design.id);
  await openImageDetail("Open Sketch image 1 of 1");

  await userEvent.press(screen.getByRole("button", { name: "Remove image" }));

  expect(screen.getByText("Remove this image and its notes?")).toBeTruthy();

  await userEvent.press(screen.getByRole("button", { name: "Remove image and notes" }));
  await act(async () => {});
  await act(async () => live.notify("images"));
  await act(async () => live.notify("image_notes"));

  expect(listDesignImages(database, design.id)).toEqual([]);
  expect(listDesignImageNotes(database, design.id)).toEqual([]);
  expect(screen.queryByText("Remove this image and its notes?")).toBeNull();
});

test("a removal that does not land keeps the image open and says so", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "sketch bytes", 1000);
  await renderGallery(design.id);
  await openImageDetail("Open Sketch image 1 of 1");

  // The Design leaves the catalog while the image detail is open, so the removal
  // answers design-missing; the live read has not run, so the gallery still
  // shows the image the owner is trying to remove.
  database.db.update(designs).set({ deletedAt: 2000 }).where(eq(designs.id, design.id)).run();

  await userEvent.press(screen.getByRole("button", { name: "Remove image" }));
  await userEvent.press(screen.getByRole("button", { name: "Remove image and notes" }));
  await act(async () => {});

  expect(screen.getByLabelText("Image detail")).toBeTruthy();
  expect(screen.getByText("The image could not be removed.")).toBeTruthy();
  expect(listDesignImages(database, design.id)).toHaveLength(1);
});
