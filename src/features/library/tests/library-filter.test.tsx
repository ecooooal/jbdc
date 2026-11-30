import { screen, userEvent, within } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { createTempDatabase } from "@/features/database/testing";
import { changeStatus, createDesign } from "@/features/designs";
import { createMaterial } from "@/features/materials";
import { createCollection } from "@/features/taxonomy";
import { renderLibraryScreen } from "./library-screen-fixtures";

/** Runs a seed create and returns its Design; a refusal fails the test. */
function createStoredDesign(...args: Parameters<typeof createDesign>) {
  const result = createDesign(...args);

  if (result.kind !== "stored") throw new Error(result.message);

  return result.design;
}

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));

// The native dropdown's portal waits for a trigger measurement Jest never
// fires. Render its rows inline, inside the real root and items, so the
// density switch is reachable the way the Library screen's suite reaches it.
jest.mock("@/shared/components/ui/dropdown-menu", () => {
  const actual = jest.requireActual("@/shared/components/ui/dropdown-menu");
  const React = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");

  return {
    ...actual,
    DropdownMenuContent: ({ children }: { children?: ReactNode }) =>
      React.createElement(View, null, children),
  };
});

let database: ReturnType<typeof createTempDatabase>["database"];
let dispose: () => void;

beforeEach(() => {
  ({ database, dispose } = createTempDatabase());
  jest.clearAllMocks();
});

afterEach(() => {
  dispose();
});

async function renderLibrary() {
  return renderLibraryScreen(database);
}

/** The filter sheet's body, once Filter has opened it. */
function filterSheet() {
  return within(screen.getByTestId("filter-sheet"));
}

/** One facet's box of rows. */
function facet(testID: "filter-statuses" | "filter-collections" | "filter-materials") {
  return within(filterSheet().getByTestId(testID));
}

async function openFilters(user: ReturnType<typeof userEvent.setup>) {
  await user.press(screen.getByRole("button", { name: "Filter" }));
}

/** Two Collections with one Design each, freshest in Spring. */
function seedFilterableDesigns() {
  const spring = createCollection(database, { name: "Spring" }, 1);
  const autumn = createCollection(database, { name: "Autumn" }, 2);

  createStoredDesign(database, { name: "Spring dress", collectionId: spring.id }, 2000);
  createStoredDesign(database, { name: "Autumn coat", collectionId: autumn.id }, 1000);

  return { spring, autumn };
}

test("Filter opens the filter sheet with five Statuses and the live Collections and Materials", async () => {
  const user = userEvent.setup();

  createCollection(database, { name: "Spring", year: 2027 }, 1);
  createCollection(database, { name: "Autumn" }, 2);
  createMaterial(database, { name: "Silk crêpe" }, 1);
  createMaterial(database, { name: "Wool" }, 2);

  await renderLibrary();
  await openFilters(user);

  expect(screen.getByTestId("filter-sheet")).toBeTruthy();

  const statuses = facet("filter-statuses");

  expect(statuses.getAllByRole("checkbox")).toHaveLength(5);

  for (const name of ["Concept", "In Development", "Approved", "Produced", "Rejected"]) {
    expect(statuses.getByRole("checkbox", { name })).toBeTruthy();
  }

  expect(facet("filter-collections").getByRole("checkbox", { name: "Spring (2027)" })).toBeTruthy();
  expect(facet("filter-collections").getByRole("checkbox", { name: "Autumn" })).toBeTruthy();
  expect(facet("filter-materials").getByRole("checkbox", { name: "Silk crêpe" })).toBeTruthy();
  expect(facet("filter-materials").getByRole("checkbox", { name: "Wool" })).toBeTruthy();
});

test("a facet choice narrows the grid live and Done closes the sheet", async () => {
  const user = userEvent.setup();

  seedFilterableDesigns();

  await renderLibrary();

  expect(screen.getByText("Spring dress")).toBeTruthy();
  expect(screen.getByText("Autumn coat")).toBeTruthy();

  await openFilters(user);
  await user.press(facet("filter-collections").getByRole("checkbox", { name: "Spring" }));

  // The grid behind the sheet already reflects the choice.
  expect(screen.getByText("Spring dress")).toBeTruthy();
  expect(screen.queryByText("Autumn coat")).toBeNull();

  await user.press(filterSheet().getByRole("button", { name: "Done" }));

  // The body stays built — that is what keeps the next open quick — but a
  // closed sheet leaves nothing of itself reachable.
  expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
  expect(screen.getByText("Collection · Spring")).toBeTruthy();
  expect(screen.queryByText("Autumn coat")).toBeNull();
});

test("several Collections count the facet pill and its X resets the facet", async () => {
  const user = userEvent.setup();

  seedFilterableDesigns();

  await renderLibrary();
  await openFilters(user);

  const collections = facet("filter-collections");

  await user.press(collections.getByRole("checkbox", { name: "Spring" }));
  await user.press(collections.getByRole("checkbox", { name: "Autumn" }));
  await user.press(filterSheet().getByRole("button", { name: "Done" }));

  expect(screen.getByText("Collection · 2")).toBeTruthy();
  expect(screen.getByText("Spring dress")).toBeTruthy();
  expect(screen.getByText("Autumn coat")).toBeTruthy();

  await user.press(screen.getByRole("button", { name: "Clear collection filter" }));

  expect(screen.queryByText("Collection · 2")).toBeNull();
  expect(screen.getByText("Spring dress")).toBeTruthy();
  expect(screen.getByText("Autumn coat")).toBeTruthy();
});

test("a facet with nothing to offer reads one quiet line", async () => {
  const user = userEvent.setup();

  createStoredDesign(database, { name: "Only design" }, 1000);

  await renderLibrary();
  await openFilters(user);

  expect(facet("filter-collections").getByText("No collections yet.")).toBeTruthy();
  expect(facet("filter-materials").getByText("No materials yet.")).toBeTruthy();
});

test("Clear filters waits, disabled, until a facet leaves its default", async () => {
  const user = userEvent.setup();

  createStoredDesign(database, { name: "Only design" }, 1000);

  await renderLibrary();
  await openFilters(user);

  const clear = filterSheet().getByRole("button", { name: "Clear filters" });

  expect(clear).toBeDisabled();

  await user.press(facet("filter-statuses").getByRole("checkbox", { name: "Rejected" }));

  expect(clear).toBeEnabled();

  await user.press(clear);

  expect(clear).toBeDisabled();
  expect(facet("filter-statuses").getByRole("checkbox", { name: "Rejected" })).not.toBeChecked();
});

test("Clear filters returns the Status facet to the default four", async () => {
  const user = userEvent.setup();

  createStoredDesign(database, { name: "Active dress" }, 2000);
  const rejected = createStoredDesign(database, { name: "Rejected coat" }, 1000);

  changeStatus(
    database,
    rejected.id,
    { status: "rejected", reason: "Too costly", potentialImprovements: null },
    1500,
  );

  await renderLibrary();
  await openFilters(user);

  await user.press(facet("filter-statuses").getByRole("checkbox", { name: "Rejected" }));

  expect(screen.getByText("Rejected coat")).toBeTruthy();

  await user.press(filterSheet().getByRole("button", { name: "Clear filters" }));

  expect(facet("filter-statuses").getByRole("checkbox", { name: "Rejected" })).not.toBeChecked();

  for (const name of ["Concept", "In Development", "Approved", "Produced"]) {
    expect(facet("filter-statuses").getByRole("checkbox", { name })).toBeChecked();
  }

  expect(screen.queryByText("Rejected coat")).toBeNull();
  expect(screen.getByText("Active dress")).toBeTruthy();
});

test("the single view pages the filtered result and its counter tells the truth", async () => {
  const user = userEvent.setup();
  const spring = createCollection(database, { name: "Spring" }, 1);

  createCollection(database, { name: "Autumn" }, 2);
  createStoredDesign(database, { name: "Spring skirt", collectionId: spring.id }, 2000);
  createStoredDesign(database, { name: "Spring dress", collectionId: spring.id }, 1500);
  createStoredDesign(database, { name: "Autumn coat" }, 1000);

  await renderLibrary();
  await openFilters(user);
  await user.press(facet("filter-collections").getByRole("checkbox", { name: "Spring" }));
  await user.press(filterSheet().getByRole("button", { name: "Done" }));
  await user.press(screen.getByRole("switch", { name: "Single view" }));

  const headings = within(screen.getByTestId("single-view")).getAllByRole("heading");

  expect(headings).toHaveLength(2);
  expect(headings[0]).toHaveTextContent("Spring skirt");
  expect(headings[1]).toHaveTextContent("Spring dress");
  expect(screen.getByText("1 / 2")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Add design" })).toBeTruthy();
});
