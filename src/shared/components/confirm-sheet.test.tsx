import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ConfirmSheet } from "./confirm-sheet";

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function renderSheet(overrides: { onCancel?: () => void; onConfirm?: () => void } = {}) {
  return render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <ConfirmSheet
        open
        title="Delete permanently?"
        closeLabel="Close delete permanently"
        confirmLabel="Delete permanently"
        confirmAccessibilityLabel="Delete this design permanently"
        onCancel={overrides.onCancel ?? jest.fn()}
        onConfirm={overrides.onConfirm ?? jest.fn()}
      >
        This deletes the design, its History, and its images.
      </ConfirmSheet>
    </SafeAreaProvider>,
  );
}

test("states what confirming destroys and offers Keep", async () => {
  await renderSheet();

  expect(screen.getByText("Delete permanently?")).toBeTruthy();
  expect(screen.getByText("This deletes the design, its History, and its images.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Keep" })).toBeTruthy();
});

test("Keep and the destructive action report their own facts", async () => {
  const onCancel = jest.fn();
  const onConfirm = jest.fn();

  await renderSheet({ onCancel, onConfirm });

  fireEvent.press(screen.getByRole("button", { name: "Keep" }));
  expect(onCancel).toHaveBeenCalledTimes(1);

  fireEvent.press(screen.getByRole("button", { name: "Delete this design permanently" }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
});
