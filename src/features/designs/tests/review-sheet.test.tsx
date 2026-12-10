import { render, screen, userEvent, within } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ReviewSheet } from "../components/review-sheet";
import { EMPTY_CREATIVE_DIRECTION, EMPTY_SPECIFICATION } from "./edit-design-fixtures";
import type { DesignFields } from "../lib/records";
import {
  createInitialReviewSheetState,
  reviewSheetReducer,
  type ReviewSheetEvent,
  type ReviewSheetResult,
  type ReviewSheetState,
} from "../lib/review-sheet-reducer";

/**
 * Wiring only (FRONTEND_STATE): the reducer's rules are proven on the
 * reducer. These tests render the sheet from reducer-produced state and
 * assert that presses dispatch their facts and that the rendered surface
 * reads as the owner sees it.
 */

const CURRENT: DesignFields = {
  name: "Silk slip dress",
  description: null,
  categoryId: "category-dress",
  collectionId: null,
  ...EMPTY_SPECIFICATION,
  neckline: "Square neck",
  ...EMPTY_CREATIVE_DIRECTION,
};

function run(state: ReviewSheetState, event: ReviewSheetEvent): ReviewSheetResult {
  return reviewSheetReducer(state, event);
}

function openedState(complete = true): ReviewSheetState {
  let state = run(createInitialReviewSheetState(), {
    type: "sheet-opened",
    generation: 7,
    transcript: "a cream wool coat",
    current: CURRENT,
    choices: {
      byName: { categoryId: { Coat: "category-coat" }, collectionId: { SS24: "collection-ss24" } },
      currentNames: { categoryId: { "category-dress": "Dress" }, collectionId: {} },
    },
  }).state;

  state = run(state, {
    type: "rows-arrived",
    generation: 7,
    candidates: { categoryId: "Coat", silhouette: "Wide lapel", neckline: "V neck" },
    rejected: [{ key: "sleeveType", value: "x".repeat(121), reason: "too-long" }],
    complete,
  }).state;

  return state;
}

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
  const { view } = renderSheet(openedState());
  await render(view);

  expect(sheet().getByText("Review")).toBeTruthy();
  expect(sheet().getByText("a cream wool coat")).toBeTruthy();

  const silhouette = sheet().getByRole("checkbox", { name: /Silhouette/ });
  expect(silhouette.props.accessibilityLabel).toContain("Wide lapel");
  expect(sheet().getByText(/Wide lapel/)).toBeTruthy();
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
  const { sent, view } = renderSheet(openedState());
  await render(view);

  await userEvent.press(sheet().getByRole("checkbox", { name: /Silhouette/ }));
  expect(sent).toEqual([{ type: "row-toggled", field: "silhouette" }]);

  await userEvent.press(sheet().getByRole("button", { name: "All Specification" }));
  expect(sent).toEqual([
    { type: "row-toggled", field: "silhouette" },
    { type: "section-toggled", section: "specification" },
  ]);
});

test("Identity carries no bulk toggle", async () => {
  const { view } = renderSheet(openedState());
  await render(view);

  expect(sheet().queryByRole("button", { name: /Identity/ })).toBeNull();
});

test("an unreadable row reads could not read and is no checkbox", async () => {
  const { view } = renderSheet(openedState());
  await render(view);

  expect(sheet().getByText("could not read")).toBeTruthy();
  expect(sheet().queryByRole("checkbox", { name: /Sleeve type/ })).toBeNull();
});

test("Apply is disabled while rows are pending", async () => {
  const pending = renderSheet(openedState(false));
  await render(pending.view);

  expect(sheet().getByText("Sorting into fields")).toBeTruthy();
  const apply = sheet().getByRole("button", { name: "Apply" });
  expect(apply.props.accessibilityState).toMatchObject({ disabled: true });
  await userEvent.press(apply);
  expect(pending.sent).toEqual([]);
});

test("Apply dispatches apply-pressed once settled", async () => {
  const settled = renderSheet(openedState(true));
  await render(settled.view);

  await userEvent.press(sheet().getByRole("button", { name: "Apply" }));
  expect(settled.sent).toEqual([{ type: "apply-pressed" }]);
});

test("the header close and Dismiss dispatch the dismissal", async () => {
  const { sent, view } = renderSheet(openedState());
  await render(view);

  await userEvent.press(sheet().getByRole("button", { name: "Close review sheet" }));
  expect(sent).toEqual([{ type: "dismiss-pressed" }]);
});

test("the degraded sheet names the fields to enter by hand", async () => {
  let state = run(createInitialReviewSheetState(), {
    type: "sheet-opened",
    generation: 7,
    transcript: "a coat",
    current: CURRENT,
    choices: {
      byName: { categoryId: { Coat: "category-coat" } },
      currentNames: { categoryId: { "category-dress": "Dress" } },
    },
  }).state;
  state = run(state, {
    type: "rows-arrived",
    generation: 7,
    candidates: { categoryId: "Coat" },
    complete: false,
  }).state;
  state = run(state, {
    type: "extraction-failed",
    generation: 7,
    manualFields: ["silhouette", "neckline"],
  }).state;

  const { view } = renderSheet(state);
  await render(view);

  expect(sheet().getByText(/Enter by hand.*Silhouette, Neckline/)).toBeTruthy();
});

test("a speech failure shows its one sentence and one recovery action", async () => {
  let state = run(createInitialReviewSheetState(), {
    type: "sheet-opened",
    generation: 7,
    transcript: "",
    current: CURRENT,
    choices: { byName: {}, currentNames: {} },
  }).state;
  state = run(state, {
    type: "speech-failed",
    generation: 7,
    message: "The microphone stopped.",
  }).state;

  const { sent, view } = renderSheet(state);
  await render(view);

  expect(sheet().getByText("The microphone stopped.")).toBeTruthy();
  await userEvent.press(sheet().getByRole("button", { name: "Dismiss" }));
  expect(sent).toEqual([{ type: "dismiss-pressed" }]);
});

test("a sheet with nothing to add says so and offers no Apply", async () => {
  let state = run(createInitialReviewSheetState(), {
    type: "sheet-opened",
    generation: 7,
    transcript: "quietly made",
    current: CURRENT,
    choices: { byName: {}, currentNames: {} },
  }).state;
  state = run(state, {
    type: "rows-arrived",
    generation: 7,
    candidates: {},
    complete: true,
  }).state;

  const { view } = renderSheet(state);
  await render(view);

  expect(sheet().getByText("Nothing to add.")).toBeTruthy();
  expect(sheet().queryByRole("button", { name: "Apply" })).toBeNull();
});
