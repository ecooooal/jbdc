import { render, screen, userEvent, within } from "@testing-library/react-native";
import { router } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DatabaseProvider } from "@/features/database/react";
import { createSyncSubscribe, createTempDatabase } from "@/features/database/testing";
import { createStoredDesign } from "@/features/designs/testing";
import { createStoredCategory, createStoredCollection } from "@/features/taxonomy/testing";
import { TrashScreen } from "../react";
import { trashDesign } from "../lib/records";

jest.mock("expo-router", () => ({
  router: { back: jest.fn(), dismissTo: jest.fn() },
}));

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/** The sync subscribe the provider uses. */
const live = createSyncSubscribe();

let database: ReturnType<typeof createTempDatabase>["database"];
let dispose: () => void;

beforeEach(() => {
  ({ database, dispose } = createTempDatabase());
  jest.clearAllMocks();
});

afterEach(() => {
  dispose();
});

/** The Trash screen inside the provider seam a real launch supplies. */
async function renderTrash() {
  return render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <DatabaseProvider database={database} subscribe={live.subscribe}>
        <TrashScreen />
      </DatabaseProvider>
    </SafeAreaProvider>,
  );
}

/** One Design in Trash, with the Category and Collection it chose. */
function trashedDesign(now = 10) {
  const category = createStoredCategory(database, { name: "Knitwear" });
  const collection = createStoredCollection(database, { name: "Spring", year: 2027 });
  const design = createStoredDesign(
    database,
    { name: "Wool coat", categoryId: category.id, collectionId: collection.id },
    now,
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

test("confirming the purge closes the question", async () => {
  trashedDesign();
  const user = userEvent.setup();

  await renderTrash();
  await user.press(screen.getByRole("button", { name: "Delete permanently" }));
  await user.press(screen.getByRole("button", { name: "Delete this design permanently" }));

  expect(screen.queryByTestId("purge-sheet")).toBeNull();
});

test("an empty Trash says so and offers the Library", async () => {
  const user = userEvent.setup();

  await renderTrash();

  expect(screen.getByText("Trash is empty")).toBeTruthy();
  expect(screen.getByText("Designs you remove will appear here.")).toBeTruthy();

  await user.press(screen.getByRole("button", { name: "View the library" }));

  expect(router.dismissTo).toHaveBeenCalledWith("/");
});
