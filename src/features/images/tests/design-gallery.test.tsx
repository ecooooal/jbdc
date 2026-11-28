import { eq } from "drizzle-orm";
import { Dimensions } from "react-native";
import { act, fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { designs } from "@/features/database";
import type { ImageStore } from "../lib/image-store";
import { listDesignImageNotes, listDesignImages } from "../lib/records";
import type { ImagePicker, ImagePickResult } from "../lib/image-picker";
import {
  addNote,
  attach,
  database,
  galleryDesign,
  live,
  renderGallery,
  setupDesignGalleryFixtures,
  sourceFile,
  store,
} from "./design-gallery-fixtures";

setupDesignGalleryFixtures();

/** The journey counter's accessible name: the one line the pager reads over the photography. */
function counterName(): string {
  return screen.getByTestId("gallery-journey-counter").props.accessibilityLabel;
}

/** A stage tab by its stage name; its accessible name carries the image count. */
function stageTab(label: string) {
  return screen.getByRole("tab", { name: new RegExp(`^${label},`) });
}

test("the stage block shows one tab for each of the four stages", async () => {
  const design = galleryDesign("Early concept");

  await renderGallery(design.id);

  for (const label of ["Inspiration", "Sketch", "Prototype", "Final"]) {
    expect(stageTab(label)).toBeTruthy();
  }
});

test("each stage tab names its stage and carries its image count", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "inspiration", "inspiration bytes", 1000);
  await attach(design.id, "inspiration", "second inspiration", 2000);
  await attach(design.id, "final", "final bytes", 3000);
  await renderGallery(design.id);

  const tabs = within(screen.getByTestId("stage-tabs"));

  expect(tabs.getAllByRole("tab").map((tab) => tab.props.accessibilityLabel)).toEqual([
    "Inspiration, 2 images",
    "Sketch, 0 images",
    "Prototype, 0 images",
    "Final, 1 image",
  ]);
});

test("the stage tab for the gallery's stage is the selected one", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "sketch bytes", 1000);
  await attach(design.id, "final", "final bytes", 2000);
  await renderGallery(design.id);

  expect(stageTab("Final").props.accessibilityState).toMatchObject({
    selected: true,
  });
  expect(stageTab("Inspiration").props.accessibilityState).toMatchObject({
    selected: false,
  });
  expect(stageTab("Sketch").props.accessibilityState).toMatchObject({
    selected: false,
  });
  expect(stageTab("Prototype").props.accessibilityState).toMatchObject({
    selected: false,
  });
});

test("the active stage tab follows the pager when a swipe settles on another stage", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "inspiration", "inspiration bytes", 1000);
  await attach(design.id, "final", "final bytes", 2000);
  await renderGallery(design.id);

  expect(stageTab("Final").props.accessibilityState).toMatchObject({
    selected: true,
  });

  const pageWidth = Dimensions.get("window").width;

  await fireEvent(screen.getByTestId("gallery-pager"), "momentumScrollEnd", {
    nativeEvent: { contentOffset: { x: 0 }, layoutMeasurement: { width: pageWidth } },
  });

  expect(stageTab("Inspiration").props.accessibilityState).toMatchObject({
    selected: true,
  });
  expect(stageTab("Final").props.accessibilityState).toMatchObject({
    selected: false,
  });
});

test("pressing a stage tab selects that stage's oldest image", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "first sketch", 1000);
  await attach(design.id, "sketch", "second sketch", 2000);
  await attach(design.id, "final", "final bytes", 3000);
  await renderGallery(design.id);

  // The Cover is the Final image; pressing Sketch must move the pager to the
  // older of its two images, not to the newest or the one already on screen.
  expect(counterName()).toBe("Final image 3 of 3");

  await userEvent.press(stageTab("Sketch"));

  expect(counterName()).toBe("Sketch image 1 of 3");
  expect(stageTab("Sketch").props.accessibilityState).toMatchObject({
    selected: true,
  });
});

test("the stage row opens on a stage press", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "sketch bytes", 1000);
  await attach(design.id, "final", "final bytes", 2000);
  await renderGallery(design.id);

  // The active Final row starts open; the active press closes it, and choosing
  // another stage opens that stage's row.
  await userEvent.press(stageTab("Final"));
  expect(screen.queryByTestId("stage-row")).toBeNull();

  await userEvent.press(stageTab("Sketch"));

  const row = within(screen.getByTestId("stage-row"));

  expect(row.getByRole("button", { name: "Sketch image 1 of 2" })).toBeTruthy();
});

test("pressing the active stage closes its row", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "final", "final bytes", 1000);
  await renderGallery(design.id);

  expect(screen.getByTestId("stage-row")).toBeTruthy();

  await userEvent.press(stageTab("Final"));

  expect(screen.queryByTestId("stage-row")).toBeNull();
});

test("the plus card is the stage row's last item", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "final", "first final", 1000);
  await attach(design.id, "final", "second final", 2000);
  await renderGallery(design.id);

  const controls = within(screen.getByTestId("stage-row")).getAllByRole("button");

  expect(controls.map((control) => control.props.accessibilityLabel)).toEqual([
    "Final image 1 of 2",
    "Final image 2 of 2",
    "Add images to Final",
  ]);
});

test("the selected image is marked in the stage row", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "final", "first final", 1000);
  await attach(design.id, "final", "second final", 2000);
  await renderGallery(design.id);

  const row = within(screen.getByTestId("stage-row"));

  expect(
    row.getByRole("button", { name: "Final image 2 of 2" }).props.accessibilityState,
  ).toMatchObject({
    selected: true,
  });
  expect(
    row.getByRole("button", { name: "Final image 1 of 2" }).props.accessibilityState,
  ).toMatchObject({
    selected: false,
  });
});

test("pressing a stage-row thumb moves the pager to that image", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "final", "first final", 1000);
  await attach(design.id, "final", "second final", 2000);
  await renderGallery(design.id);

  // The Cover is the newest Final; the row lists the stage oldest first, so the
  // first thumb is the image the pager must walk back to.
  expect(counterName()).toBe("Final image 2 of 2");

  await userEvent.press(screen.getByRole("button", { name: "Final image 1 of 2" }));

  expect(counterName()).toBe("Final image 1 of 2");
});

test("the stage row numbers its thumbs across the journey, not within the stage", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "first sketch", 1000);
  await attach(design.id, "sketch", "second sketch", 2000);
  await attach(design.id, "final", "final bytes", 3000);
  await renderGallery(design.id);

  // Final holds one image and it is the journey's third, so the row reads the
  // same number the counter will read once that thumb is pressed.
  await userEvent.press(
    within(screen.getByTestId("stage-row")).getByRole("button", { name: "Final image 3 of 3" }),
  );

  expect(counterName()).toBe("Final image 3 of 3");
  expect(screen.queryByRole("button", { name: "Final image 1 of 1" })).toBeNull();
});

test("an empty stage's row shows only the plus card", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "sketch bytes", 1000);
  await renderGallery(design.id);

  await userEvent.press(stageTab("Prototype"));

  const row = within(screen.getByTestId("stage-row"));

  expect(row.getAllByRole("button")).toHaveLength(1);
  expect(row.getByRole("button", { name: "Add images to Prototype" })).toBeTruthy();
});

test("the four stage controls are one tab row", async () => {
  const design = galleryDesign("Early concept");

  await renderGallery(design.id);

  // Only the tab row answers to a stage's name; the section index below keeps
  // its own labels. Every stage tab sits inside the one capsule.
  const row = within(screen.getByTestId("stage-tabs"));

  expect(row.getAllByRole("tab").map((tab) => tab.props.testID)).toEqual([
    "stage-tab-inspiration",
    "stage-tab-sketch",
    "stage-tab-prototype",
    "stage-tab-final",
  ]);
});

test("the journey counter names the stage and the position across the journey", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "sketch bytes", 1000);
  await attach(design.id, "final", "final bytes", 2000);
  await renderGallery(design.id);

  expect(counterName()).toBe("Final image 2 of 2");
});

test("a pager settle selects the page it landed on", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "inspiration", "inspiration bytes", 1000);
  await attach(design.id, "final", "final bytes", 2000);
  await renderGallery(design.id);

  expect(counterName()).toBe("Final image 2 of 2");

  const pageWidth = Dimensions.get("window").width;

  await fireEvent(screen.getByTestId("gallery-pager"), "momentumScrollEnd", {
    nativeEvent: { contentOffset: { x: 0 }, layoutMeasurement: { width: pageWidth } },
  });

  expect(counterName()).toBe("Inspiration image 1 of 2");
});

test("the pager fits the whole image inside its stage", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "sketch bytes", 1000);
  await renderGallery(design.id);

  expect(screen.getAllByTestId("gallery-page-image")[0].props.contentFit).toBe("contain");
});

test("a design with no images keeps the dashed frame and no chrome", async () => {
  const design = galleryDesign("Early concept");

  await renderGallery(design.id);

  expect(screen.getByTestId("gallery-pager-placeholder")).toBeTruthy();
  expect(screen.getByText("No photography yet")).toBeTruthy();
  expect(screen.queryByTestId("gallery-journey-counter")).toBeNull();
  expect(screen.queryByLabelText("Notes (0)")).toBeNull();
});

test("an empty stage on a design with images keeps the dashed frame and drops the chrome", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "sketch bytes", 1000);
  await attach(design.id, "final", "final bytes", 2000);
  await renderGallery(design.id);

  await userEvent.press(stageTab("Prototype"));

  expect(screen.getByTestId("gallery-pager-placeholder")).toBeTruthy();
  expect(screen.getByText("No Prototype images yet")).toBeTruthy();
  expect(screen.queryByTestId("gallery-journey-counter")).toBeNull();
  expect(screen.queryByLabelText("Notes (0)")).toBeNull();
});

test("the plus card opens the source sheet on the stage it sits on, and picks nothing yet", async () => {
  const design = galleryDesign("Wool coat");
  const picker: ImagePicker = {
    pick: jest.fn(async (): Promise<ImagePickResult> => ({ kind: "cancelled" })),
  };

  await renderGallery(design.id, picker);

  await userEvent.press(stageTab("Sketch"));
  await userEvent.press(screen.getByRole("button", { name: "Add images to Sketch" }));

  const sheet = within(screen.getByTestId("attach-sheet"));

  expect(sheet.getByText("Add images to Sketch")).toBeTruthy();
  expect(sheet.getByRole("button", { name: "Take photo" })).toBeTruthy();
  expect(sheet.getByRole("button", { name: "Choose from library" })).toBeTruthy();
  expect(picker.pick).not.toHaveBeenCalled();

  // Closing the sheet is a change of mind, not an attach.
  await userEvent.press(sheet.getByRole("button", { name: "Close add images" }));

  expect(screen.queryByTestId("attach-sheet")).toBeNull();
  expect(picker.pick).not.toHaveBeenCalled();
});

test("the plus card attaches the picked files to the stage the owner chose", async () => {
  const design = galleryDesign("Wool coat");
  const frontPath = sourceFile("front.jpg", "front bytes");
  const backPath = sourceFile("back.jpg", "back bytes");
  const picker: ImagePicker = {
    pick: jest.fn(async (): Promise<ImagePickResult> => ({
      kind: "picked",
      sourcePaths: [frontPath, backPath],
    })),
  };

  await renderGallery(design.id, picker);

  await userEvent.press(stageTab("Sketch"));
  await userEvent.press(screen.getByRole("button", { name: "Add images to Sketch" }));
  await userEvent.press(screen.getByRole("button", { name: "Choose from library" }));

  // Let the picked files land, then report the write the way the app's change
  // listener does, so the live read re-runs without a manual refresh.
  await act(async () => {});
  await act(async () => live.notify("images"));

  expect(picker.pick).toHaveBeenCalledWith("library");
  expect(screen.getByRole("button", { name: "Sketch image 1 of 2" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Sketch image 2 of 2" })).toBeTruthy();
  expect(listDesignImages(database, design.id).map((image) => image.kind)).toEqual([
    "sketch",
    "sketch",
  ]);
});

test("a copy that fails leaves the stage unchanged and says so", async () => {
  const design = galleryDesign("Wool coat");
  const sourcePath = sourceFile("front.jpg", "front bytes");
  const failing: ImageStore = {
    ...store,
    async copy() {
      throw new Error("unreadable picked file");
    },
  };
  const picker: ImagePicker = {
    pick: async () => ({ kind: "picked", sourcePaths: [sourcePath] }),
  };

  await renderGallery(design.id, picker, failing);

  await userEvent.press(screen.getByRole("button", { name: "Add images to Final" }));
  await userEvent.press(screen.getByRole("button", { name: "Take photo" }));
  await act(async () => {});

  expect(screen.getByText("The images could not be added.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Final image 1 of 1" })).toBeNull();
  expect(listDesignImages(database, design.id)).toEqual([]);
});

test("a refused camera permission says the camera is off, not that the images failed", async () => {
  const design = galleryDesign("Wool coat");
  const picker: ImagePicker = { pick: async () => ({ kind: "denied" }) };

  await renderGallery(design.id, picker);

  await userEvent.press(screen.getByRole("button", { name: "Add images to Final" }));
  await userEvent.press(screen.getByRole("button", { name: "Take photo" }));
  await act(async () => {});

  expect(screen.getByText("Camera access is off. Allow it in Settings.")).toBeTruthy();
  expect(screen.queryByText("The images could not be added.")).toBeNull();
  expect(listDesignImages(database, design.id)).toEqual([]);
});

/** A Design holding one Sketch, rendered with a picker that hands the same bytes back. */
async function renderRepeatedPick(bytes: string) {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", bytes, 1000);

  const picker: ImagePicker = {
    pick: async () => ({ kind: "picked", sourcePaths: [sourceFile("repeat.jpg", bytes)] }),
  };

  await renderGallery(design.id, picker);

  return design;
}

/** Picks through the plus card on the named stage and lets the write land. */
async function pickFromThePlusCard(stage: string) {
  await userEvent.press(screen.getByRole("button", { name: `Add images to ${stage}` }));
  await userEvent.press(screen.getByRole("button", { name: "Take photo" }));
  await act(async () => {});
}

test("one skipped file says the image is already on the design", async () => {
  const design = await renderRepeatedPick("sketch bytes");

  await pickFromThePlusCard("Sketch");

  expect(screen.getByText("That image is already on this design.")).toBeTruthy();
  expect(listDesignImages(database, design.id)).toHaveLength(1);
});

test("several skipped files are counted in the sentence", async () => {
  const design = galleryDesign("Wool coat");

  await attach(design.id, "sketch", "first bytes", 1000);
  await attach(design.id, "sketch", "second bytes", 2000);

  const picker: ImagePicker = {
    pick: async () => ({
      kind: "picked",
      sourcePaths: [
        sourceFile("repeat-one.jpg", "first bytes"),
        sourceFile("repeat-two.jpg", "second bytes"),
      ],
    }),
  };

  await renderGallery(design.id, picker);
  await pickFromThePlusCard("Sketch");

  expect(screen.getByText("2 of those images are already on this design.")).toBeTruthy();
  expect(listDesignImages(database, design.id)).toHaveLength(2);
});

test("the already-added notice reads muted, never destructive", async () => {
  await renderRepeatedPick("sketch bytes");

  await pickFromThePlusCard("Sketch");

  const notice = screen.getByText("That image is already on this design.");

  expect(notice.props.className).toContain("text-muted-foreground");
  expect(notice.props.className).not.toContain("text-destructive");
});

/** Opens the image detail on the pager's current image. */
async function openImageDetail(name: string) {
  await userEvent.press(screen.getByRole("button", { name }));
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
