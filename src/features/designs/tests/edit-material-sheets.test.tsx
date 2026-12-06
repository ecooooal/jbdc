import { act, fireEvent, screen, userEvent, within } from "@testing-library/react-native";
import { MATERIAL_NAME_POLICY } from "@/features/materials";
import { createStoredMaterial } from "@/features/materials/testing";
import {
  addMaterialUse,
  database,
  live,
  newDesign,
  renderEdit,
  setupEditDesignFixtures,
} from "./edit-design-screen-fixtures";

jest.mock("expo-router", () => jest.requireActual("./edit-router-mock"));

setupEditDesignFixtures();

/** The block's last row is the one way into the Add material sheet. */
async function openAddSheet() {
  await userEvent.press(screen.getByRole("button", { name: "Add material" }));
}

/** The Material trigger opens its own sheet above Add material; the option picks it. */
async function chooseMaterial(name: string) {
  await userEvent.press(addSheet().getByRole("button", { name: "Material" }));
  await userEvent.press(addSheet().getByRole("button", { name }));
}

function addSheet() {
  return within(screen.getByTestId("add-material-sheet"));
}

function editSheet() {
  return within(screen.getByTestId("edit-material-sheet"));
}

function newMaterialSheet() {
  return within(screen.getByTestId("new-material-sheet"));
}

/** A Design with one recorded Wool use. */
function designWithWoolUse() {
  const design = newDesign();
  const wool = createStoredMaterial(database, { name: "Wool" });

  addMaterialUse(design.id, { materialId: wool.id, colour: "Charcoal", role: "main" });

  return { design, wool };
}

describe("the Add material sheet", () => {
  test("the block's last row opens it with Material, Colour, and Role", async () => {
    const design = newDesign();

    await renderEdit(design.id);

    expect(screen.queryByTestId("add-material-sheet")).toBeNull();

    await openAddSheet();

    expect(addSheet().getByText("Add material")).toBeTruthy();
    expect(addSheet().getByTestId("sheet-body-scroll")).toBeTruthy();
    expect(addSheet().getByLabelText("Material")).toBeTruthy();
    expect(addSheet().getByLabelText("Colour")).toBeTruthy();
    expect(addSheet().getByLabelText("Role")).toBeTruthy();
    expect(addSheet().getByRole("button", { name: "Close add material" })).toBeTruthy();
    expect(addSheet().getByRole("button", { name: "Cancel" })).toBeTruthy();
    expect(addSheet().getByRole("button", { name: "Add to design" })).toBeTruthy();
  });

  test("Cancel closes the sheet", async () => {
    const design = newDesign();

    createStoredMaterial(database, { name: "Wool" });

    await renderEdit(design.id);
    await openAddSheet();
    await chooseMaterial("Wool");
    await fireEvent.changeText(addSheet().getByLabelText("Colour"), "Ivory");
    await userEvent.press(addSheet().getByRole("button", { name: "Cancel" }));

    expect(screen.queryByTestId("add-material-sheet")).toBeNull();
  });
});

describe("the New material sheet", () => {
  test("opens above Add material and Return adds the Material to the list", async () => {
    const design = newDesign();

    await renderEdit(design.id);
    await openAddSheet();
    await userEvent.press(addSheet().getByRole("button", { name: "New material" }));

    // Both sheets are open: the New material sheet sits above the Add material one.
    expect(screen.getByTestId("add-material-sheet")).toBeTruthy();
    expect(newMaterialSheet().getByTestId("sheet-body-scroll")).toBeTruthy();
    expect(newMaterialSheet().getByLabelText("New material name")).toBeTruthy();
    expect(newMaterialSheet().getByRole("button", { name: "Close new material" })).toBeTruthy();

    await fireEvent.changeText(
      newMaterialSheet().getByLabelText("New material name"),
      "Silk crêpe",
    );
    await fireEvent(newMaterialSheet().getByLabelText("New material name"), "submitEditing");
    await act(async () => live.notify("materials"));

    expect(screen.queryByTestId("new-material-sheet")).toBeNull();
    expect(addSheet().getByText("Silk crêpe")).toBeTruthy();
  });

  test("the name field stops at the Material policy's cap", async () => {
    const design = newDesign();

    await renderEdit(design.id);
    await openAddSheet();
    await userEvent.press(addSheet().getByRole("button", { name: "New material" }));

    expect(newMaterialSheet().getByLabelText("New material name")).toHaveProp(
      "maxLength",
      MATERIAL_NAME_POLICY.cap,
    );
  });

  test("a refused name keeps the sheet open with the write's sentence and the draft", async () => {
    const design = newDesign();

    createStoredMaterial(database, { name: "Wool" });

    await renderEdit(design.id);
    await openAddSheet();
    await userEvent.press(addSheet().getByRole("button", { name: "New material" }));
    await userEvent.type(newMaterialSheet().getByLabelText("New material name"), "Wool");
    await userEvent.press(newMaterialSheet().getByRole("button", { name: "Add to list" }));

    expect(newMaterialSheet().getByText("That material is already in the list.")).toBeTruthy();
  });

  test("Cancel returns to Add material with its choices intact", async () => {
    const design = newDesign();

    createStoredMaterial(database, { name: "Wool" });

    await renderEdit(design.id);
    await openAddSheet();
    await chooseMaterial("Wool");
    await fireEvent.changeText(addSheet().getByLabelText("Colour"), "Ivory");
    await userEvent.press(addSheet().getByRole("radio", { name: "Secondary" }));
    await userEvent.press(addSheet().getByRole("button", { name: "New material" }));
    await userEvent.press(newMaterialSheet().getByRole("button", { name: "Cancel" }));

    expect(screen.queryByTestId("new-material-sheet")).toBeNull();
    expect(addSheet().getByLabelText("Colour")).toHaveDisplayValue("Ivory");
  });
});

describe("the Edit material sheet", () => {
  test("a Material use row opens it with the stored Material, colour, and role", async () => {
    const { design } = designWithWoolUse();

    await renderEdit(design.id);
    await userEvent.press(screen.getByRole("button", { name: "Edit Wool (Charcoal)" }));

    expect(editSheet().getByText("Edit material")).toBeTruthy();
    expect(editSheet().getByTestId("sheet-body-scroll")).toBeTruthy();
    expect(editSheet().getByLabelText("Colour")).toHaveDisplayValue("Charcoal");
    expect(editSheet().getByRole("radio", { name: "Main" })).toBeChecked();
    expect(editSheet().getByRole("button", { name: "Remove from design" })).toBeTruthy();
    expect(editSheet().getByRole("button", { name: "Close material" })).toBeTruthy();
    expect(editSheet().getByRole("button", { name: "Done" })).toBeTruthy();
  });

  test("the Material trigger stacks its choice sheet above Edit material", async () => {
    const { design } = designWithWoolUse();

    createStoredMaterial(database, { name: "Linen" });

    await renderEdit(design.id);
    await userEvent.press(screen.getByRole("button", { name: "Edit Wool (Charcoal)" }));

    // The trigger opens the choice sheet above Edit material, listing the stored Materials.
    await userEvent.press(editSheet().getByRole("button", { name: "Material" }));

    expect(
      within(screen.getByTestId("choice-sheet")).getByRole("button", { name: "Linen" }),
    ).toBeTruthy();
  });

  test("Done closes the Material sheet", async () => {
    const { design } = designWithWoolUse();

    await renderEdit(design.id);
    await userEvent.press(screen.getByRole("button", { name: "Edit Wool (Charcoal)" }));
    await fireEvent.changeText(editSheet().getByLabelText("Colour"), "Black");
    await userEvent.press(editSheet().getByRole("button", { name: "Done" }));

    expect(screen.queryByTestId("edit-material-sheet")).toBeNull();
  });

  test("the header's X closes the Material sheet", async () => {
    const { design } = designWithWoolUse();

    await renderEdit(design.id);
    await userEvent.press(screen.getByRole("button", { name: "Edit Wool (Charcoal)" }));
    await fireEvent.changeText(editSheet().getByLabelText("Colour"), "Black");
    await userEvent.press(editSheet().getByRole("button", { name: "Close material" }));

    expect(screen.queryByTestId("edit-material-sheet")).toBeNull();
  });

  test("Remove from design arms the confirm word on the first press", async () => {
    const { design } = designWithWoolUse();

    await renderEdit(design.id);
    await userEvent.press(screen.getByRole("button", { name: "Edit Wool (Charcoal)" }));
    await userEvent.press(editSheet().getByRole("button", { name: "Remove from design" }));

    // The first press only arms: the trash becomes the confirm word.
    expect(editSheet().getByText("Remove")).toBeTruthy();
  });
});

describe("the retired inline editors", () => {
  test("the Specification tab holds no Material editor outside a sheet", async () => {
    const { design } = designWithWoolUse();

    await renderEdit(design.id);

    expect(screen.queryByTestId("add-material-sheet")).toBeNull();
    expect(screen.queryByTestId("edit-material-sheet")).toBeNull();
    expect(screen.queryByLabelText("Colour")).toBeNull();

    // The editor only exists once the sheet is open, and is gone when it closes.
    await openAddSheet();
    expect(addSheet().getByLabelText("Colour")).toBeTruthy();

    await userEvent.press(addSheet().getByRole("button", { name: "Close add material" }));

    expect(screen.queryByLabelText("Colour")).toBeNull();
  });
});
