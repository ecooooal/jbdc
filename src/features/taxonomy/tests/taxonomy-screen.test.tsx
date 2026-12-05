import { act, render, screen, userEvent, within } from "@testing-library/react-native";
import { eq } from "drizzle-orm";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { designs } from "@/features/database";
import { DatabaseProvider } from "@/features/database/react";
import { createSyncSubscribe, createTempDatabase } from "@/features/database/testing";
import { rebuildTaxonomySearchText } from "@/features/designs";
import { createStoredDesign } from "@/features/designs/testing";
import { renameTaxonomyEntry, type RenameEntry } from "@/features/taxonomy";
import { TaxonomyScreen } from "@/features/taxonomy/react";
import {
  CATEGORY_NAME_POLICY,
  deleteCategory,
  listCategories,
  listCollections,
} from "../lib/records";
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

/** The stored search text, the one column a Design read never returns. */
function searchTextOf(designId: string): string {
  return (
    database.db
      .select({ searchText: designs.searchText })
      .from(designs)
      .where(eq(designs.id, designId))
      .get()?.searchText ?? ""
  );
}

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
  expect(listCollections(database)).toHaveLength(1);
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

test("Delete removes the entry from the list", async () => {
  const knitwear = createStoredCategory(database, { name: "Knitwear" });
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
  const knitwear = createStoredCategory(database, { name: "Knitwear" });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Delete Knitwear" }));
  await user.press(screen.getByRole("button", { name: "Keep" }));

  expect(screen.getByTestId(`taxonomy-category-${knitwear.id}`)).toBeTruthy();
  expect(screen.queryByTestId("delete-taxonomy-sheet")).toBeNull();
});

test("a Category row opens the edit sheet prefilled with its name", async () => {
  const knitwear = createStoredCategory(database, { name: "Knitwear" });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Edit Knitwear" }));

  expect(screen.getByTestId("edit-category-sheet")).toBeTruthy();
  expect(screen.getByLabelText("Edit category name")).toHaveDisplayValue("Knitwear");
  expect(screen.queryByLabelText("Edit collection year")).toBeNull();
  expect(listCategories(database)).toContainEqual({ id: knitwear.id, name: "Knitwear" });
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

test("saving a renamed Category updates the row", async () => {
  const knitwear = createStoredCategory(database, { name: "Knitwear" });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Edit Knitwear" }));
  await user.clear(screen.getByLabelText("Edit category name"));
  await user.type(screen.getByLabelText("Edit category name"), "Tailoring");
  await user.press(screen.getByRole("button", { name: "Save" }));
  await act(async () => live.notify("categories"));

  expect(row("category", knitwear.id).getByText("Tailoring")).toBeTruthy();
  expect(screen.queryByTestId("edit-category-sheet")).toBeNull();
  expect(listCategories(database).map((category) => category.name)).toContain("Tailoring");
});

test("saving a renamed Category rebuilds its Designs' search text", async () => {
  const knitwear = createStoredCategory(database, { name: "Knitwear" });
  const design = createStoredDesign(database, { name: "Silk slip dress", categoryId: knitwear.id });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Edit Knitwear" }));
  await user.clear(screen.getByLabelText("Edit category name"));
  await user.type(screen.getByLabelText("Edit category name"), "Tailoring");
  await user.press(screen.getByRole("button", { name: "Save" }));
  await act(async () => live.notify("categories"));

  expect(searchTextOf(design.id)).toBe("silk slip dress tailoring");
  expect(row("category", knitwear.id).getByText("Tailoring")).toBeTruthy();
});

test("editing a Collection's year changes its label", async () => {
  const spring = createStoredCollection(database, { name: "Spring", year: 2027 });
  const user = userEvent.setup();

  await renderList();
  await user.press(screen.getByRole("button", { name: "Edit Spring (2027)" }));
  await user.clear(screen.getByLabelText("Edit collection year"));
  await user.type(screen.getByLabelText("Edit collection year"), "2028");
  await user.press(screen.getByRole("button", { name: "Save" }));
  await act(async () => live.notify("collections"));

  expect(row("collection", spring.id).getByText("Spring (2028)")).toBeTruthy();
  expect(listCollections(database)).toEqual([{ ...spring, year: 2028 }]);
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
  expect(listCategories(database).filter((category) => category.name === "Dress")).toHaveLength(1);
  expect(listCategories(database).map((category) => category.name)).toContain("Knitwear");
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
  expect(listCategories(database).map((category) => category.name)).not.toContain("Tailoring");
});
