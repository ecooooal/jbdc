import { fireEvent, render, screen } from "@testing-library/react-native";
import { MaterialUseRolePicker } from "../components/material-use-role-picker";

/**
 * The reanimated stand-in's reduce-motion switch: the setup mock reads this
 * global, so a suite sets it before mounting and restores it afterwards.
 */
function setReducedMotion(reduced: boolean): void {
  (globalThis as { __reducedMotion?: boolean }).__reducedMotion = reduced;
}

afterEach(() => {
  setReducedMotion(false);
});

describe("the role picker's press", () => {
  test("the rows carry no scale and each washes in and out over 120ms", async () => {
    await render(<MaterialUseRolePicker value="main" onChange={jest.fn()} />);

    for (const [name, role] of [
      ["Main", "main"],
      ["Secondary", "secondary"],
      ["Other", "other"],
    ] as const) {
      const row = screen.getByRole("radio", { name });
      const wash = screen.getByTestId(`material-use-role-wash-${role}`);

      expect(row.props.className).not.toContain("scale");
      expect(wash).toHaveStyle({
        opacity: 0,
        transitionProperty: "opacity",
        transitionDuration: "120ms",
      });

      await fireEvent(row, "pressIn");

      expect(wash).toHaveStyle({ opacity: 1 });

      await fireEvent(row, "pressOut");

      expect(wash).toHaveStyle({ opacity: 0 });
    }
  });

  test("each row holds its own press state", async () => {
    await render(<MaterialUseRolePicker value="main" onChange={jest.fn()} />);

    await fireEvent(screen.getByRole("radio", { name: "Main" }), "pressIn");

    expect(screen.getByTestId("material-use-role-wash-secondary")).toHaveStyle({ opacity: 0 });
    expect(screen.getByTestId("material-use-role-wash-other")).toHaveStyle({ opacity: 0 });
  });

  test("reduced motion keeps the wash and drops the 120ms beat", async () => {
    setReducedMotion(true);

    await render(<MaterialUseRolePicker value="main" onChange={jest.fn()} />);

    const wash = screen.getByTestId("material-use-role-wash-main");

    expect(wash).toHaveStyle({
      opacity: 0,
      transitionProperty: "opacity",
      transitionDuration: "0ms",
    });

    await fireEvent(screen.getByRole("radio", { name: "Main" }), "pressIn");

    expect(wash).toHaveStyle({ opacity: 1 });
  });
});
