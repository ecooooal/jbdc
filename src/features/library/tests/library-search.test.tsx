import { screen, userEvent, within } from "@testing-library/react-native";
import { createTempDatabase } from "@/features/database/testing";
import { createDesign } from "@/features/designs";
import { renderLibraryScreen } from "./library-screen-fixtures";

/** Runs a seed create and returns its Design; a refusal fails the test. */
function createStoredDesign(...args: Parameters<typeof createDesign>) {
  const result = createDesign(...args);

  if (result.kind !== "stored") throw new Error(result.message);

  return result.design;
}

jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));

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

/** Two designs, one of which the query "crepe" matches. */
function seedSearchableDesigns() {
  createStoredDesign(database, { name: "Crepe slip" }, 2000);
  createStoredDesign(database, { name: "Wool coat" }, 1000);
}

/** The search sheet's body, once Search has opened it. */
function searchSheet() {
  return within(screen.getByTestId("search-sheet"));
}

/** Types a query into the open search sheet and submits it. */
async function submitQuery(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.press(screen.getByRole("button", { name: "Search" }));
  const sheet = searchSheet();

  await user.type(sheet.getByLabelText("Search designs"), text);
  await user.press(sheet.getByRole("button", { name: "Search" }));
}

test("Search opens the search sheet with a field for the query", async () => {
  const user = userEvent.setup();

  await renderLibrary();
  await user.press(screen.getByRole("button", { name: "Search" }));

  expect(screen.getByTestId("search-sheet")).toBeTruthy();
  expect(searchSheet().getByLabelText("Search designs")).toBeTruthy();
  expect(searchSheet().getByRole("button", { name: "Close search" })).toBeTruthy();
});

test("submitting the query closes the sheet, narrows the grid, and leaves the query pill", async () => {
  seedSearchableDesigns();
  const user = userEvent.setup();

  await renderLibrary();
  await submitQuery(user, "  crepe  ");

  expect(screen.queryByTestId("search-sheet")).toBeNull();
  expect(screen.getByText("Search · crepe")).toBeTruthy();
  expect(screen.getByText("Crepe slip")).toBeTruthy();
  expect(screen.queryByText("Wool coat")).toBeNull();
});

test("the query pill reopens the prefilled sheet and a dismiss keeps the query", async () => {
  seedSearchableDesigns();
  const user = userEvent.setup();

  await renderLibrary();
  await submitQuery(user, "crepe");

  await user.press(screen.getByRole("button", { name: "Search · crepe" }));

  const sheet = searchSheet();
  const field = sheet.getByLabelText("Search designs");

  expect(field.props.value).toBe("crepe");

  await user.clear(field);
  await user.type(field, "wool");
  await user.press(sheet.getByRole("button", { name: "Close search" }));

  expect(screen.queryByTestId("search-sheet")).toBeNull();
});

test("the query pill's X clears only the query and returns the unfiltered grid", async () => {
  seedSearchableDesigns();
  const user = userEvent.setup();

  await renderLibrary();
  await submitQuery(user, "crepe");

  expect(screen.queryByText("Wool coat")).toBeNull();

  await user.press(screen.getByRole("button", { name: "Clear search" }));

  expect(screen.queryByText("Search · crepe")).toBeNull();
  expect(screen.getByText("Crepe slip")).toBeTruthy();
  expect(screen.getByText("Wool coat")).toBeTruthy();
});
