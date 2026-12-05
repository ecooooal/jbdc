import { act, render, screen, userEvent, within } from "@testing-library/react-native";
import { router } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DatabaseProvider } from "@/features/database/react";
import { createSyncSubscribe, createTempDatabase } from "@/features/database/testing";
import { NewDesignForm } from "@/features/designs/react";
import { deleteCategory } from "@/features/taxonomy";
import { createStoredCategory } from "@/features/taxonomy/testing";

jest.mock("expo-router", () => ({ router: { back: jest.fn() } }));

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const live = createSyncSubscribe();

beforeEach(() => {
  jest.clearAllMocks();
});

function renderForm(database: ReturnType<typeof createTempDatabase>["database"]) {
  return render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <DatabaseProvider database={database} subscribe={live.subscribe}>
        <NewDesignForm />
      </DatabaseProvider>
    </SafeAreaProvider>,
  );
}

/** Opens the one taxonomy sheet from the form's Category and collection block. */
async function openTaxonomy() {
  await userEvent.press(screen.getByRole("button", { name: "Category and collection" }));
}

test("a blank name shows its sentence and a named form returns to the Library", async () => {
  const { database, dispose } = createTempDatabase();
  const user = userEvent.setup();

  try {
    await renderForm(database);

    await user.press(screen.getByRole("button", { name: "Create design" }));

    expect(screen.getByText("A design needs a name.")).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Design name"), "Silk slip dress");
    await user.press(screen.getByRole("button", { name: "Create design" }));

    expect(screen.queryByText("A design needs a name.")).toBeNull();
    expect(router.back).toHaveBeenCalledTimes(1);
  } finally {
    dispose();
  }
});

test("a category created from its sheet stays listed and the form returns to the Library", async () => {
  const { database, dispose } = createTempDatabase();
  const user = userEvent.setup();

  try {
    await renderForm(database);

    await user.type(screen.getByLabelText("Design name"), "Silk slip dress");
    await openTaxonomy();
    await user.press(screen.getByRole("button", { name: "New category" }));
    await user.type(screen.getByLabelText("New category name"), "Knitwear");
    await user.press(screen.getByRole("button", { name: "Add to list" }));
    await act(async () => live.notify("categories"));

    const taxonomySheet = within(screen.getByTestId("taxonomy-sheet"));

    expect(taxonomySheet.getByText("Knitwear")).toBeTruthy();

    await user.press(taxonomySheet.getByRole("button", { name: "Close category and collection" }));
    await user.press(screen.getByRole("button", { name: "Create design" }));

    expect(router.back).toHaveBeenCalled();
  } finally {
    dispose();
  }
});

test("a collection created from its sheet keeps the optional year", async () => {
  const { database, dispose } = createTempDatabase();
  const user = userEvent.setup();

  try {
    await renderForm(database);

    await openTaxonomy();
    await user.press(screen.getByRole("button", { name: "New collection" }));
    await user.type(screen.getByLabelText("New collection name"), "Spring 2027");
    await user.type(screen.getByLabelText("New collection year"), "2027");
    await user.press(screen.getByRole("button", { name: "Add to list" }));
    await act(async () => live.notify("collections"));

    const taxonomySheet = within(screen.getByTestId("taxonomy-sheet"));

    expect(taxonomySheet.getByText("Spring 2027 (2027)")).toBeTruthy();

    await user.press(taxonomySheet.getByRole("button", { name: "Close category and collection" }));

    // The block reads the same sentence as the picker row, year included.
    expect(screen.getByText("No category · Spring 2027 (2027)")).toBeTruthy();
  } finally {
    dispose();
  }
});

test("a chosen category the ready picker no longer lists shows no removed row", async () => {
  const { database, dispose } = createTempDatabase();
  const user = userEvent.setup();

  try {
    const dresses = createStoredCategory(database, { name: "Dresses" });

    await renderForm(database);
    await openTaxonomy();

    await user.press(screen.getByRole("button", { name: "Category" }));
    await user.press(
      within(screen.getByTestId("choice-sheet")).getByRole("button", { name: "Dresses" }),
    );

    deleteCategory(database, dresses.id);
    await act(async () => live.notify("categories"));

    // The form has no stored value to keep: while the picker can answer, its
    // live rows are the only label source, so a vanished row must not become
    // a removed entry the owner could choose again.
    expect(
      screen.getByRole("button", { name: "Category and collection" }),
    ).toHaveAccessibilityValue({ text: "No category or collection" });
    expect(screen.queryByText(/\(removed\)/)).toBeNull();
  } finally {
    dispose();
  }
});

test("the block reads the picked pair and a refusal stays in the new-entry sheet", async () => {
  const { database, dispose } = createTempDatabase();
  const user = userEvent.setup();

  try {
    await renderForm(database);

    expect(screen.getByText("No category or collection")).toBeTruthy();

    await openTaxonomy();

    const taxonomySheet = within(screen.getByTestId("taxonomy-sheet"));

    await user.press(taxonomySheet.getByRole("button", { name: "New collection" }));
    await user.type(screen.getByLabelText("New collection name"), "   ");
    await user.press(screen.getByRole("button", { name: "Add to list" }));

    expect(screen.getByText("A collection needs a name.")).toBeTruthy();

    await user.press(
      within(screen.getByTestId("new-collection-sheet")).getByRole("button", { name: "Cancel" }),
    );

    expect(screen.queryByTestId("new-collection-sheet")).toBeNull();
    expect(screen.getByTestId("taxonomy-sheet")).toBeTruthy();
  } finally {
    dispose();
  }
});

test("an invalid collection year keeps the sheet open and the corrected year is listed", async () => {
  const { database, dispose } = createTempDatabase();
  const user = userEvent.setup();

  try {
    await renderForm(database);

    await openTaxonomy();
    await user.press(screen.getByRole("button", { name: "New collection" }));
    await user.type(screen.getByLabelText("New collection name"), "Spring");
    await user.type(screen.getByLabelText("New collection year"), "abc");
    await user.press(screen.getByRole("button", { name: "Add to list" }));

    expect(
      screen.getByText("A collection year must be a whole number between 1 and 9999."),
    ).toBeTruthy();
    expect(screen.getByLabelText("New collection name")).toHaveDisplayValue("Spring");
    expect(screen.getByLabelText("New collection year")).toHaveDisplayValue("abc");

    await user.clear(screen.getByLabelText("New collection year"));
    await user.type(screen.getByLabelText("New collection year"), "2027");
    await user.press(screen.getByRole("button", { name: "Add to list" }));
    await act(async () => live.notify("collections"));

    const taxonomySheet = within(screen.getByTestId("taxonomy-sheet"));

    expect(taxonomySheet.getByText("Spring (2027)")).toBeTruthy();
    expect(screen.queryByTestId("new-collection-sheet")).toBeNull();
  } finally {
    dispose();
  }
});
