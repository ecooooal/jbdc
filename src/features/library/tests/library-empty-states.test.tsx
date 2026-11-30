import { screen, userEvent, within } from "@testing-library/react-native";
import { createTempDatabase } from "@/features/database/testing";
import { changeStatus, createDesign } from "@/features/designs";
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

/** Types a query into the search sheet and submits it. */
async function search(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.press(screen.getByRole("button", { name: "Search" }));

  const sheet = within(screen.getByTestId("search-sheet"));

  await user.type(sheet.getByLabelText("Search designs"), text);
  await user.press(sheet.getByRole("button", { name: "Search" }));
}

test("an empty catalog reads The library is empty and keeps the way to add one", async () => {
  await renderLibrary();

  expect(screen.getByText("The library is empty")).toBeTruthy();
  expect(screen.getByText("Designs you add will appear here.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Create a design" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Add design" })).toBeTruthy();
});

test("a filter that matches nothing reads No designs match and clears the search", async () => {
  const user = userEvent.setup();

  createStoredDesign(database, { name: "Wool coat" });

  await renderLibrary();
  await search(user, "zzz");

  expect(screen.getByText("No designs match")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Add design" })).toBeTruthy();

  const empty = within(screen.getByTestId("library-empty-no-match"));

  await user.press(empty.getByRole("button", { name: "Clear search" }));

  expect(screen.queryByText("No designs match")).toBeNull();
  expect(screen.getByText("Wool coat")).toBeTruthy();
  expect(screen.queryByText("Search · zzz")).toBeNull();
});

test("a catalog of only rejected Designs reads No active designs and Show all statuses reveals them", async () => {
  const user = userEvent.setup();
  const rejected = createStoredDesign(database, { name: "Rejected coat" }, 1000);

  changeStatus(
    database,
    rejected.id,
    { status: "rejected", reason: "Too costly", potentialImprovements: null },
    1500,
  );

  await renderLibrary();

  expect(screen.getByText("No active designs")).toBeTruthy();
  expect(screen.getByText("Rejected designs are hidden.")).toBeTruthy();
  expect(screen.queryByText("Rejected coat")).toBeNull();

  const empty = within(screen.getByTestId("library-empty-no-active"));

  await user.press(empty.getByRole("button", { name: "Show all statuses" }));

  expect(screen.queryByText("No active designs")).toBeNull();
  expect(screen.getByText("Rejected coat")).toBeTruthy();
  expect(screen.getByText("Status · 5")).toBeTruthy();
});
