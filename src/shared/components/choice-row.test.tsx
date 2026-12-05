import { fireEvent, render, screen } from "@testing-library/react-native";
import { ChoiceRow } from "./choice-row";

test("a multiple choice is a checkbox that reads its state", async () => {
  const onPress = jest.fn();

  await render(
    <ChoiceRow label="Wool" selected selection="multiple" mark="check" onPress={onPress} />,
  );

  const row = screen.getByRole("checkbox", { name: "Wool" });

  expect(row.props.accessibilityState).toEqual({ checked: true });

  fireEvent.press(row);

  expect(onPress).toHaveBeenCalledTimes(1);
});

test("a single choice is a button with a selected state", async () => {
  const onPress = jest.fn();

  await render(<ChoiceRow label="Produced" selected={false} onPress={onPress} />);

  const row = screen.getByRole("button", { name: "Produced" });

  expect(row.props.accessibilityState).toEqual({ selected: false });

  fireEvent.press(row);

  expect(onPress).toHaveBeenCalledTimes(1);
});

test("a disclosure row announces whether it is expanded", async () => {
  await render(<ChoiceRow label="Rejected" selected={false} expanded onPress={jest.fn()} />);

  expect(screen.getByRole("button", { name: "Rejected" }).props.accessibilityState).toEqual({
    selected: false,
    expanded: true,
  });
});
