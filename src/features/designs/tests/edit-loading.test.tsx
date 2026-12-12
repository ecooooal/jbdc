import { render, screen } from "@testing-library/react-native";
import { EditLoading } from "../components/edit-loading";

test("the loading frame names the wait once and carries Edit's shape", async () => {
  await render(<EditLoading />);

  const frame = screen.getByLabelText("Loading design");

  expect(frame.props.accessibilityState).toEqual({ busy: true });

  for (const testID of [
    "edit-loading",
    "edit-loading-name",
    "edit-loading-status",
    "edit-loading-taxonomy",
    "edit-loading-description",
    "edit-loading-tabs",
    "edit-loading-rows",
  ]) {
    expect(screen.getByTestId(testID)).toBeTruthy();
  }
});
