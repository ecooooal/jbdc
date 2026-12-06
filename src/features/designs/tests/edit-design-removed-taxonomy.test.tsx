import { screen, userEvent } from "@testing-library/react-native";
import { createStoredDesign } from "@/features/designs/testing";
import { deleteCategory } from "@/features/taxonomy";
import { createStoredCategory } from "@/features/taxonomy/testing";
import {
  database,
  openRow,
  renderEdit,
  setupEditDesignFixtures,
} from "./edit-design-screen-fixtures";

jest.mock("expo-router", () => jest.requireActual("./edit-router-mock"));

setupEditDesignFixtures();

/** The identity row, as the screen reads it back to a screen reader. */
function taxonomyRow() {
  return screen.getByRole("button", { name: "Category and collection" });
}

/** Opens the taxonomy sheet, then its Category choice sheet. */
async function openCategoryPicker() {
  await openRow("Category and collection");
  await userEvent.press(screen.getByRole("button", { name: "Category" }));
}

/** A Design filed under a Category that was removed from the picker. */
function designWithRemovedCategory() {
  const category = createStoredCategory(database, { name: "Knitwear" });
  const design = createStoredDesign(database, {
    name: "Silk slip dress",
    categoryId: category.id,
  });

  deleteCategory(database, category.id);

  return design;
}

describe("a selection whose taxonomy row was removed", () => {
  test("Edit keeps the Category's name and marks it removed", async () => {
    const design = designWithRemovedCategory();

    await renderEdit(design.id);

    expect(taxonomyRow()).toHaveAccessibilityValue({
      text: "Knitwear (removed) · No collection",
    });
    expect(screen.getByText("Knitwear (removed) · No collection")).toBeTruthy();
  });

  test("the choice sheet offers the removed Category as the chosen row", async () => {
    const design = designWithRemovedCategory();

    await renderEdit(design.id);
    await openCategoryPicker();

    expect(screen.getByRole("button", { name: "Knitwear (removed)" })).toBeSelected();
  });

  test("clearing the removed Category drops the marker", async () => {
    const design = designWithRemovedCategory();

    await renderEdit(design.id);
    await openCategoryPicker();
    await userEvent.press(screen.getByRole("button", { name: "No category" }));

    expect(taxonomyRow()).toHaveAccessibilityValue({ text: "No category or collection" });
    expect(screen.queryByText(/\(removed\)/)).toBeNull();
  });

  test("choosing a live Category re-labels the row", async () => {
    const design = designWithRemovedCategory();

    createStoredCategory(database, { name: "Bridal" });

    await renderEdit(design.id);
    await openCategoryPicker();
    await userEvent.press(screen.getByRole("button", { name: "Bridal" }));

    expect(taxonomyRow()).toHaveAccessibilityValue({ text: "Bridal · No collection" });
    expect(screen.queryByText(/\(removed\)/)).toBeNull();
  });
});
