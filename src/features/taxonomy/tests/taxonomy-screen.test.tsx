import { act, render, screen, userEvent, within } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DatabaseProvider } from "@/features/database/react";
import { createSyncSubscribe, createTempDatabase } from "@/features/database/testing";
import { rebuildTaxonomySearchText } from "@/features/designs";
import { createStoredDesign } from "@/features/designs/testing";
import { renameTaxonomyEntry, type RenameEntry } from "@/features/taxonomy";
import { TaxonomyScreen } from "@/features/taxonomy/react";
import { CATEGORY_NAME_POLICY, deleteCategory, listCategories } from "../lib/records";
import { createStoredCategory, createStoredCollection } from "../testing";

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

/** The route's binding: the shipped composed write. */
const renameEntry: RenameEntry = (kind, id, draft) =>
  renameTaxonomyEntry(database, kind, id, draft, rebuildTaxonomySearchText);

/** The management screen inside the provider seams a real launch supplies. */
async function renderList() {
  return render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <DatabaseProvider database={database} subscribe={live.subscribe}>
        <TaxonomyScreen renameEntry={renameEntry} />
      </DatabaseProvider>
    </SafeAreaProvider>,
  );
}

/** The row the Owner reads for one live entry. */
function row(kind: "category" | "collection", id: string) {
  return within(screen.getByTestId(`taxonomy-${kind}-${id}`));
}

test("each section's rows carry the number of Designs that use them", async () => {
  const knitwear = createStoredCategory(database, { name: "Knitwear" });
  const spring = createStoredCollection(database, { name: "Spring", year: 2027 });
  createStoredDesign(database, {
    name: "Ribbed top",
    categoryId: knitwear.id,
    collectionId: spring.id,
  });
  createStoredDesign(database, { name: "Wool dress", categoryId: knitwear.id });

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
});

test("the entry name field carries the Category policy's cap", async () => {
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "New category" }));

  expect(screen.getByLabelText("New category name")).toHaveProp(
    "maxLength",
    CATEGORY_NAME_POLICY.cap,
  );
});

test("a refused new collection names its label and keeps the draft", async () => {
  createStoredCollection(database, { name: "Spring", year: 2027 });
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
});

test("the delete confirmation names how many Designs use the entry", async () => {
  const knitwear = createStoredCategory(database, { name: "Knitwear" });
  createStoredDesign(database, { name: "Ribbed top", categoryId: knitwear.id });
  createStoredDesign(database, { name: "Wool dress", categoryId: knitwear.id });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Delete Knitwear" }));

  expect(screen.getByText("Delete category?")).toBeTruthy();
  expect(screen.getByText("2 designs use Knitwear. They keep showing it.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Keep" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Delete category" })).toBeTruthy();
});

test("confirming Delete closes the question", async () => {
  createStoredCategory(database, { name: "Knitwear" });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Delete Knitwear" }));
  await user.press(screen.getByRole("button", { name: "Delete category" }));

  expect(screen.queryByTestId("delete-taxonomy-sheet")).toBeNull();
});

test("Keep leaves the entry in the list", async () => {
  const knitwear = createStoredCategory(database, { name: "Knitwear" });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Delete Knitwear" }));
  await user.press(screen.getByRole("button", { name: "Keep" }));

  expect(screen.getByTestId(`taxonomy-category-${knitwear.id}`)).toBeTruthy();
  expect(screen.queryByTestId("delete-taxonomy-sheet")).toBeNull();
});

test("a Category row opens the edit sheet prefilled with its name", async () => {
  createStoredCategory(database, { name: "Knitwear" });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Edit Knitwear" }));

  expect(screen.getByTestId("edit-category-sheet")).toBeTruthy();
  expect(screen.getByLabelText("Edit category name")).toHaveDisplayValue("Knitwear");
  expect(screen.queryByLabelText("Edit collection year")).toBeNull();
});

test("a Collection row opens the edit sheet prefilled with its name and year", async () => {
  createStoredCollection(database, { name: "Spring", year: 2027 });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Edit Spring (2027)" }));

  expect(screen.getByTestId("edit-collection-sheet")).toBeTruthy();
  expect(screen.getByLabelText("Edit collection name")).toHaveDisplayValue("Spring");
  expect(screen.getByLabelText("Edit collection year")).toHaveDisplayValue("2027");
});

test("saving a renamed Category closes the sheet", async () => {
  createStoredCategory(database, { name: "Knitwear" });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Edit Knitwear" }));
  await user.clear(screen.getByLabelText("Edit category name"));
  await user.type(screen.getByLabelText("Edit category name"), "Tailoring");
  await user.press(screen.getByRole("button", { name: "Save" }));

  expect(screen.queryByTestId("edit-category-sheet")).toBeNull();
});

test("editing a Collection's year closes the sheet", async () => {
  createStoredCollection(database, { name: "Spring", year: 2027 });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Edit Spring (2027)" }));
  await user.clear(screen.getByLabelText("Edit collection year"));
  await user.type(screen.getByLabelText("Edit collection year"), "2028");
  await user.press(screen.getByRole("button", { name: "Save" }));

  expect(screen.queryByTestId("edit-collection-sheet")).toBeNull();
});

test("a collision keeps the edit sheet open with its draft", async () => {
  createStoredCategory(database, { name: "Knitwear" });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Edit Knitwear" }));
  await user.clear(screen.getByLabelText("Edit category name"));
  await user.type(screen.getByLabelText("Edit category name"), "Dress");
  await user.press(screen.getByRole("button", { name: "Save" }));

  expect(screen.getByTestId("edit-category-sheet")).toBeTruthy();
  expect(screen.getByLabelText("Edit category name")).toHaveDisplayValue("Dress");
  expect(screen.getByText("Dress is already in the list.")).toBeTruthy();
  expect(screen.getByText("Knitwear")).toBeTruthy();
});

test("a rename of a vanished row closes the sheet without an error", async () => {
  const knitwear = createStoredCategory(database, { name: "Knitwear" });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Edit Knitwear" }));
  await user.clear(screen.getByLabelText("Edit category name"));
  await user.type(screen.getByLabelText("Edit category name"), "Tailoring");

  deleteCategory(database, knitwear.id);
  await act(async () => live.notify("categories"));

  expect(screen.getByTestId("edit-category-sheet")).toBeTruthy();
  expect(screen.queryByText("Knitwear")).toBeNull();

  await user.press(screen.getByRole("button", { name: "Save" }));

  expect(screen.queryByTestId("edit-category-sheet")).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
});
