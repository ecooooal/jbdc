import { fireEvent, render, screen } from "@testing-library/react-native";
import { AddRow, EmptyLine, EmptyState } from "./empty-state";

test("an empty page names the absence and one way out", async () => {
  const onPress = jest.fn();

  await render(
    <EmptyState
      testID="trash-empty"
      title="Trash is empty"
      body="Designs you remove will appear here."
      action={{ label: "View the library", onPress }}
    />,
  );

  expect(screen.getByTestId("trash-empty")).toBeTruthy();
  expect(screen.getByText("Trash is empty")).toBeTruthy();
  expect(screen.getByText("Designs you remove will appear here.")).toBeTruthy();

  fireEvent.press(screen.getByRole("button", { name: "View the library" }));

  expect(onPress).toHaveBeenCalledTimes(1);
});

test("an empty list line reads in the muted voice", async () => {
  await render(<EmptyLine>No materials added</EmptyLine>);

  expect(screen.getByText("No materials added")).toBeTruthy();
});

test("an add row names the row it adds", async () => {
  const onPress = jest.fn();

  await render(<AddRow label="Add material" onPress={onPress} />);

  fireEvent.press(screen.getByRole("button", { name: "Add material" }));

  expect(onPress).toHaveBeenCalledTimes(1);
});
