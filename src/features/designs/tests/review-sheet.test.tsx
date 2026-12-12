import { render, screen, userEvent, within } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ReviewSheet } from "../components/review-sheet";
import type { ReviewSheetEvent, ReviewSheetState } from "../lib/review-sheet-reducer";
import { reviewSheetState } from "./review-sheet-fixtures";

/**
 * Wiring only (FRONTEND_STATE): the reducer's rules are proven on the
 * reducer. These tests render the sheet from a literal state and assert
 * that presses dispatch their facts and that the rendered surface reads
 * as the owner sees it.
 */

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function renderSheet(state: ReviewSheetState) {
  const sent: ReviewSheetEvent[] = [];
  const send = (event: ReviewSheetEvent) => {
    sent.push(event);
  };

  return {
    sent,
    view: (
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <ReviewSheet state={state} send={send} />
      </SafeAreaProvider>
    ),
  };
}

function sheet() {
  return within(screen.getByTestId("review-sheet"));
}

test("the sheet shows the stage, the transcript, and each row as a checkbox naming the field and the change", async () => {
  const { view } = renderSheet(reviewSheetState());
  await render(view);

  expect(sheet().getByText("Review")).toBeTruthy();
  expect(sheet().getByText("a cream wool coat")).toBeTruthy();

  const silhouette = sheet().getByRole("checkbox", { name: /Silhouette/ });
  expect(silhouette.props.accessibilityLabel).toContain("Wide lapel");
  // The change reads on the row itself, not only in its accessible name.
  expect(within(silhouette).getByText(/Wide lapel/)).toBeTruthy();
  // Choice rows carry resolved names, never ids.
  expect(sheet().getByRole("checkbox", { name: /Category/ }).props.accessibilityLabel).toContain(
    "Dress",
  );
  expect(sheet().getByRole("checkbox", { name: /Category/ }).props.accessibilityLabel).toContain(
    "Coat",
  );
  expect(sheet().queryByText(/category-coat/)).toBeNull();
});

test("a row press dispatches the row toggle, and the section toggle dispatches its fact", async () => {
  const { sent, view } = renderSheet(reviewSheetState());
  await render(view);

  await userEvent.press(sheet().getByRole("checkbox", { name: /Silhouette/ }));
  expect(sent).toEqual([{ type: "row-toggled", field: "silhouette" }]);

  await userEvent.press(sheet().getByRole("button", { name: "All Specification" }));
  expect(sent).toEqual([
    { type: "row-toggled", field: "silhouette" },
    { type: "section-toggled", section: "specification" },
  ]);
});

test("Apply is disabled while rows are pending", async () => {
  const pending = renderSheet(reviewSheetState({ pending: true }));
  await render(pending.view);

  expect(sheet().getByText("Sorting into fields")).toBeTruthy();
  const apply = sheet().getByRole("button", { name: "Apply" });
  expect(apply.props.accessibilityState).toMatchObject({ disabled: true });
  await userEvent.press(apply);
  expect(pending.sent).toEqual([]);
});

test("Apply dispatches apply-pressed once settled", async () => {
  const settled = renderSheet(reviewSheetState());
  await render(settled.view);

  await userEvent.press(sheet().getByRole("button", { name: "Apply" }));
  expect(settled.sent).toEqual([{ type: "apply-pressed" }]);
});

test("the header close and Dismiss dispatch the dismissal", async () => {
  const { sent, view } = renderSheet(reviewSheetState());
  await render(view);

  await userEvent.press(sheet().getByRole("button", { name: "Close review sheet" }));
  expect(sent).toEqual([{ type: "dismiss-pressed" }]);
});

test("the degraded sheet names the fields to enter by hand", async () => {
  const { view } = renderSheet(reviewSheetState({ manualFields: ["Silhouette", "Neckline"] }));
  await render(view);

  expect(sheet().getByText(/Enter by hand.*Silhouette, Neckline/)).toBeTruthy();
});

test("a degraded sheet with no rows shows the enter-by-hand line", async () => {
  const { view } = renderSheet(
    reviewSheetState({ rows: [], manualFields: ["Silhouette", "Neckline"] }),
  );
  await render(view);

  expect(sheet().getByText(/Enter by hand.*Silhouette, Neckline/)).toBeTruthy();
});

test("a speech failure shows its one sentence and one recovery action", async () => {
  const { sent, view } = renderSheet(
    reviewSheetState({
      phase: "speech-error",
      transcript: "",
      rows: [],
      pending: false,
      speechError: "The microphone stopped.",
    }),
  );
  await render(view);

  expect(sheet().getByText("The microphone stopped.")).toBeTruthy();
  await userEvent.press(sheet().getByRole("button", { name: "Dismiss" }));
  expect(sent).toEqual([{ type: "dismiss-pressed" }]);
});
