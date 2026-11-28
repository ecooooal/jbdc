import { screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";
import { getDesign } from "@/features/designs";
import {
  database,
  newDesign,
  renderEdit,
  setupEditDesignFixtures,
} from "./edit-design-screen-fixtures";

jest.mock("expo-router", () => ({ router: { back: jest.fn(), dismissTo: jest.fn() } }));

setupEditDesignFixtures();

beforeEach(() => {
  jest.clearAllMocks();
});

describe("moving a Design to Trash from Edit", () => {
  test("the header holds one Move to trash action", async () => {
    const design = newDesign();

    await renderEdit(design.id);

    expect(screen.getByRole("button", { name: "Move to trash" })).toHaveProp(
      "accessibilityHint",
      "Moves this design to Trash",
    );
  });

  test("one press writes the removal", async () => {
    const design = newDesign();

    await renderEdit(design.id);
    await userEvent.press(screen.getByRole("button", { name: "Move to trash" }));

    expect(getDesign(database, design.id)).toBeNull();
  });

  test("the removal returns to the Library", async () => {
    const design = newDesign();

    await renderEdit(design.id);
    await userEvent.press(screen.getByRole("button", { name: "Move to trash" }));

    expect(router.dismissTo).toHaveBeenCalledWith("/");
  });
});
