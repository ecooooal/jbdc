import { act, render, screen, userEvent, within } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DatabaseProvider } from "@/features/database/react";
import { createSyncSubscribe, createTempDatabase } from "@/features/database/testing";
import { createDesign, getDesign } from "@/features/designs";
import { createCategory, createCollection } from "@/features/taxonomy";
import { TrashScreen } from "../react";
import { trashDesign } from "../lib/records";

jest.mock("expo-router", () => ({ router: { back: jest.fn() } }));

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/** The sync subscribe the provider uses; a test notifies it after a write. */
const live = createSyncSubscribe();

let database: ReturnType<typeof createTempDatabase>["database"];
let dispose: () => void;

beforeEach(() => {
  ({ database, dispose } = createTempDatabase());
});

afterEach(() => {
  dispose();
});

/** The Trash screen inside the provider seams a real launch supplies. */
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
  const category = createCategory(database, { name: "Knitwear" });
  const collection = createCollection(database, { name: "Spring", year: 2027 });
  const design = createDesign(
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

test("Restore removes the row and returns the Design to the Library", async () => {
  const design = trashedDesign();
  const user = userEvent.setup();

  await renderTrash();
  await user.press(screen.getByRole("button", { name: "Restore" }));
  await act(async () => live.notify("designs"));

  expect(screen.queryByTestId(`trash-row-${design.id}`)).toBeNull();
  expect(getDesign(database, design.id)).not.toBeNull();
});
