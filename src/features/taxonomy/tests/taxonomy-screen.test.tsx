import { act, render, screen, userEvent, within } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DatabaseProvider } from "@/features/database/react";
import { createSyncSubscribe, createTempDatabase } from "@/features/database/testing";
import { createDesign } from "@/features/designs";
import { TaxonomyScreen } from "@/features/taxonomy/react";
import { createCategory, createCollection, listCategories, listCollections } from "../lib/records";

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
  jest.clearAllMocks();
});

afterEach(() => {
  dispose();
});

/** The management screen inside the provider seams a real launch supplies. */
async function renderList() {
  return render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <DatabaseProvider database={database} subscribe={live.subscribe}>
        <TaxonomyScreen />
      </DatabaseProvider>
    </SafeAreaProvider>,
  );
}

/** The row the Owner reads for one live entry. */
function row(kind: "category" | "collection", id: string) {
  return within(screen.getByTestId(`taxonomy-${kind}-${id}`));
}

test("each section's rows carry the number of Designs that use them", async () => {
  const knitwear = createCategory(database, { name: "Knitwear" });
  const spring = createCollection(database, { name: "Spring", year: 2027 });
  createDesign(database, { name: "Ribbed top", categoryId: knitwear.id, collectionId: spring.id });
  createDesign(database, { name: "Wool dress", categoryId: knitwear.id });

  await renderList();

  expect(screen.getByRole("heading", { name: "Categories" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Collections" })).toBeTruthy();

  expect(row("category", knitwear.id).getByText("Knitwear")).toBeTruthy();
  expect(row("category", knitwear.id).getByText("2 designs")).toBeTruthy();

  expect(row("collection", spring.id).getByText("Spring (2027)")).toBeTruthy();
  expect(row("collection", spring.id).getByText("1 design")).toBeTruthy();

  const dress = listCategories(database).find((category) => category.name === "Dress");
  if (!dress) throw new Error("the Dress seed should be listed");

  expect(row("category", dress.id).getByText("0 designs")).toBeTruthy();
});

test("the list adds a Category", async () => {
  const user = userEvent.setup();

  await renderList();

  await user.press(screen.getByRole("button", { name: "New category" }));
  await user.type(screen.getByLabelText("New category name"), "Knitwear");
  await user.press(screen.getByRole("button", { name: "Add to list" }));
  await act(async () => live.notify("categories"));

  expect(screen.getByText("Knitwear")).toBeTruthy();
  expect(screen.queryByTestId("new-category-sheet")).toBeNull();
  expect(listCategories(database).map((category) => category.name)).toContain("Knitwear");
});

test("the list adds a Collection with its year", async () => {
  const user = userEvent.setup();

  await renderList();

  await user.press(screen.getByRole("button", { name: "New collection" }));
  await user.type(screen.getByLabelText("New collection name"), "Spring 2027");
  await user.type(screen.getByLabelText("New collection year"), "2027");
  await user.press(screen.getByRole("button", { name: "Add to list" }));
  await act(async () => live.notify("collections"));

  expect(screen.getByText("Spring 2027 (2027)")).toBeTruthy();
  expect(screen.queryByTestId("new-collection-sheet")).toBeNull();
  expect(listCollections(database)).toEqual([
    expect.objectContaining({ name: "Spring 2027", year: 2027 }),
  ]);
});

test("a refused new collection names its label and keeps the draft", async () => {
  createCollection(database, { name: "Spring", year: 2027 });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "New collection" }));
  await user.type(screen.getByLabelText("New collection name"), "Spring");
  await user.type(screen.getByLabelText("New collection year"), "2027");
  await user.press(screen.getByRole("button", { name: "Add to list" }));

  expect(screen.getByTestId("new-collection-sheet")).toBeTruthy();
  expect(screen.getByText("Spring (2027) is already in the list.")).toBeTruthy();
  expect(screen.getByLabelText("New collection name")).toHaveDisplayValue("Spring");
  expect(screen.getByLabelText("New collection year")).toHaveDisplayValue("2027");
  expect(listCollections(database)).toHaveLength(1);
});

test("the delete confirmation names how many Designs use the entry", async () => {
  const knitwear = createCategory(database, { name: "Knitwear" });
  createDesign(database, { name: "Ribbed top", categoryId: knitwear.id });
  createDesign(database, { name: "Wool dress", categoryId: knitwear.id });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Delete Knitwear" }));

  expect(screen.getByText("Delete category?")).toBeTruthy();
  expect(screen.getByText("2 designs use Knitwear. They keep showing it.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Keep" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Delete category" })).toBeTruthy();
});

test("Delete removes the entry from the list", async () => {
  const knitwear = createCategory(database, { name: "Knitwear" });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Delete Knitwear" }));
  await user.press(screen.getByRole("button", { name: "Delete category" }));
  await act(async () => live.notify("categories"));

  expect(screen.queryByTestId(`taxonomy-category-${knitwear.id}`)).toBeNull();
  expect(screen.queryByTestId("delete-taxonomy-sheet")).toBeNull();
  expect(listCategories(database).map((category) => category.name)).not.toContain("Knitwear");
});

test("Keep leaves the entry in the list", async () => {
  const knitwear = createCategory(database, { name: "Knitwear" });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Delete Knitwear" }));
  await user.press(screen.getByRole("button", { name: "Keep" }));

  expect(screen.getByTestId(`taxonomy-category-${knitwear.id}`)).toBeTruthy();
  expect(screen.queryByTestId("delete-taxonomy-sheet")).toBeNull();
});
