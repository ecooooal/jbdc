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
      "Opens the move to trash question",
    );
  });

  test("one press asks the question and writes nothing", async () => {
    const design = newDesign();
    const user = userEvent.setup();

    await renderEdit(design.id);
    await user.press(screen.getByRole("button", { name: "Move to trash" }));

    expect(screen.getByText("Move to trash?")).toBeTruthy();
    expect(
      screen.getByText("This design leaves the Library. Its History and images are kept."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Keep" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Move this design to trash" })).toBeTruthy();
    expect(getDesign(database, design.id)).not.toBeNull();
  });

  test("Keep closes the question and keeps the Design", async () => {
    const design = newDesign();
    const user = userEvent.setup();

    await renderEdit(design.id);
    await user.press(screen.getByRole("button", { name: "Move to trash" }));
    await user.press(screen.getByRole("button", { name: "Keep" }));

    expect(screen.queryByTestId("trash-sheet")).toBeNull();
    expect(getDesign(database, design.id)).not.toBeNull();
  });

  test("the question's confirm writes the removal", async () => {
    const design = newDesign();
    const user = userEvent.setup();

    await renderEdit(design.id);
    await user.press(screen.getByRole("button", { name: "Move to trash" }));
    await user.press(screen.getByRole("button", { name: "Move this design to trash" }));

    expect(getDesign(database, design.id)).toBeNull();
  });

  test("the confirmed removal returns to the Library", async () => {
    const design = newDesign();
    const user = userEvent.setup();

    await renderEdit(design.id);
    await user.press(screen.getByRole("button", { name: "Move to trash" }));
    await user.press(screen.getByRole("button", { name: "Move this design to trash" }));

    expect(router.dismissTo).toHaveBeenCalledWith("/");
  });
});
