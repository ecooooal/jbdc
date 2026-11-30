import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { act, render, screen, userEvent, within } from "@testing-library/react-native";
import { eq } from "drizzle-orm";
import { router } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { designEvents, designs } from "@/features/database";
import { DatabaseProvider } from "@/features/database/react";
import { createSyncSubscribe, createTempDatabase } from "@/features/database/testing";
import { createDesign, getDesign } from "@/features/designs";
import { writeImages, type ImageStore } from "@/features/images";
import { ImageStoreProvider } from "@/features/images/react";
import { createTempImageStore } from "@/features/images/testing";
import { createCategory, createCollection } from "@/features/taxonomy";
import { TrashScreen } from "../react";
import { trashDesign } from "../lib/records";

/** Runs a seed create and returns its Design; a refusal fails the test. */
function createStoredDesign(...args: Parameters<typeof createDesign>) {
  const result = createDesign(...args);

  if (result.kind !== "stored") throw new Error(result.message);

  return result.design;
}

jest.mock("expo-router", () => ({
  router: { back: jest.fn(), dismissTo: jest.fn() },
}));

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/** The sync subscribe the provider uses; a test notifies it after a write. */
const live = createSyncSubscribe();

let database: ReturnType<typeof createTempDatabase>["database"];
let dispose: () => void;
let store: ImageStore;
let storeDirectory: string;
let disposeStore: () => void;
let sourceDirectory: string;

beforeEach(() => {
  ({ database, dispose } = createTempDatabase());
  sourceDirectory = mkdtempSync(join(tmpdir(), "jbdc-trash-screen-sources-"));
  ({ store, directory: storeDirectory, dispose: disposeStore } = createTempImageStore());
  jest.clearAllMocks();
});

afterEach(() => {
  dispose();
  disposeStore();
  rmSync(sourceDirectory, { recursive: true, force: true });
});

/** The Trash screen inside the provider seams a real launch supplies. */
async function renderTrash() {
  return render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <DatabaseProvider database={database} subscribe={live.subscribe}>
        <ImageStoreProvider store={store}>
          <TrashScreen />
        </ImageStoreProvider>
      </DatabaseProvider>
    </SafeAreaProvider>,
  );
}

/** A source file on disk, the way a picked image arrives. */
function sourceFile(): string {
  const path = join(sourceDirectory, "sketch.jpg");

  writeFileSync(path, "sketch bytes");

  return path;
}

/** The names of the files the store holds. */
function storedFiles(): string[] {
  return readdirSync(storeDirectory);
}

/** One Design in Trash, with the Category and Collection it chose. */
function trashedDesign(now = 10) {
  const category = createCategory(database, { name: "Knitwear" });
  const collection = createCollection(database, { name: "Spring", year: 2027 });
  const design = createStoredDesign(
    database,
    { name: "Wool coat", categoryId: category.id, collectionId: collection.id },
    now,
  );

  trashDesign(database, design.id, Date.UTC(2026, 10, 23));

  return design;
}

/** One Design in Trash carrying an Image, so a purge has a file to release. */
async function trashedDesignWithImage() {
  const design = createStoredDesign(database, { name: "Wool coat" }, 10);

  await writeImages(
    database,
    store,
    design.id,
    { kind: "attach", images: [{ sourcePath: sourceFile(), kind: "sketch" }] },
    15,
  );
  trashDesign(database, design.id, Date.UTC(2026, 10, 23));

  return design;
}

test("lists a trashed Design with its Category, Collection, and trashed date", async () => {
  const design = trashedDesign();

  await renderTrash();

  const row = within(screen.getByTestId(`trash-row-${design.id}`));

  expect(row.getByText("Wool coat")).toBeTruthy();
  expect(row.getByText("Knitwear · Spring (2027)")).toBeTruthy();
  expect(row.getByText("Trashed Nov 23")).toBeTruthy();
  expect(row.getByRole("button", { name: "Restore" })).toBeTruthy();
});

test("Restore removes the row and returns the Design to the Library", async () => {
  const design = trashedDesign();
  const user = userEvent.setup();

  await renderTrash();
  await user.press(screen.getByRole("button", { name: "Restore" }));
  await act(async () => live.notify("designs"));

  expect(screen.queryByTestId(`trash-row-${design.id}`)).toBeNull();
  expect(getDesign(database, design.id)).not.toBeNull();
});

test("Delete permanently opens the purge question", async () => {
  trashedDesign();
  const user = userEvent.setup();

  await renderTrash();
  await user.press(screen.getByRole("button", { name: "Delete permanently" }));

  expect(screen.getByText("Delete permanently?")).toBeTruthy();
  expect(
    screen.getByText(
      "This deletes the design, its History, and its images. This cannot be undone.",
    ),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Keep" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Delete this design permanently" })).toBeTruthy();
});

test("the purge question names the History", async () => {
  trashedDesign();
  const user = userEvent.setup();

  await renderTrash();
  await user.press(screen.getByRole("button", { name: "Delete permanently" }));

  expect(within(screen.getByTestId("purge-sheet")).getByText(/its History/)).toBeTruthy();
});

test("the purge question names the images", async () => {
  trashedDesign();
  const user = userEvent.setup();

  await renderTrash();
  await user.press(screen.getByRole("button", { name: "Delete permanently" }));

  expect(within(screen.getByTestId("purge-sheet")).getByText(/its images/)).toBeTruthy();
});

test("Keep closes the question", async () => {
  trashedDesign();
  const user = userEvent.setup();

  await renderTrash();
  await user.press(screen.getByRole("button", { name: "Delete permanently" }));
  await user.press(screen.getByRole("button", { name: "Keep" }));

  expect(screen.queryByTestId("purge-sheet")).toBeNull();
});

test("Delete permanently purges the row, its History, and its file", async () => {
  const design = await trashedDesignWithImage();
  const user = userEvent.setup();

  await renderTrash();

  expect(storedFiles()).toHaveLength(1);

  await user.press(screen.getByRole("button", { name: "Delete permanently" }));
  await user.press(screen.getByRole("button", { name: "Delete this design permanently" }));
  await act(async () => live.notify("designs"));

  expect(screen.queryByTestId(`trash-row-${design.id}`)).toBeNull();
  expect(database.db.select().from(designs).all()).toEqual([]);
  expect(
    database.db.select().from(designEvents).where(eq(designEvents.designId, design.id)).all(),
  ).toEqual([]);
  expect(storedFiles()).toEqual([]);
});

test("an empty Trash says so and offers the Library", async () => {
  const user = userEvent.setup();

  await renderTrash();

  expect(screen.getByText("Trash is empty")).toBeTruthy();
  expect(screen.getByText("Designs you remove will appear here.")).toBeTruthy();

  await user.press(screen.getByRole("button", { name: "View the library" }));

  expect(router.dismissTo).toHaveBeenCalledWith("/");
});
