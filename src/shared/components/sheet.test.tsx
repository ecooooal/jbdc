import { act, render, screen, userEvent } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Keyboard, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Sheet, SheetBody } from "./sheet";

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/** The keyboard the stand-in controller reports when the sheet first renders. */
const mockKeyboard = { open: false, height: 0 };
/** The listeners the sheet keeps, by event, so a test can move the keys. */
const mockKeyboardListeners = new Map<string, (event: { height: number }) => void>();

// The controller is a native module; the sheet only asks it where the keys are
// and lets it announce the lead edge of their move, so the stand-in answers both.
jest.mock("react-native-keyboard-controller", () => ({
  KeyboardController: {
    isVisible: () => mockKeyboard.open,
    state: () => ({ height: mockKeyboard.height }),
  },
  KeyboardEvents: {
    addListener: (name: string, listener: (event: { height: number }) => void) => {
      mockKeyboardListeners.set(name, listener);

      return { remove: () => mockKeyboardListeners.delete(name) };
    },
  },
}));

/** The sheet inside the safe-area provider the app's root supplies. */
function renderSheet(children: ReactNode) {
  return render(<SafeAreaProvider initialMetrics={INITIAL_METRICS}>{children}</SafeAreaProvider>);
}

// The native hosts cannot mount in Jest. The modal stand-in renders the
// sheet's children directly and exposes the two close paths a test can drive: a
// close request (scrim, screen reader, Android Back) and a drag to the closed
// detent. The inline stand-in, which a peek sheet uses, exposes the two gesture
// rests instead and no close path at all. Both print their detents, the active
// index, the second detent's bottom inset — the one the keyboard moves — and
// whether the host springs the card between heights.
jest.mock("@swmansion/react-native-bottom-sheet", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { Pressable, Text, View } =
    jest.requireActual<typeof import("react-native")>("react-native");

  /** The detents as the test reads them: values in order, closed marked. */
  function detentSummary(
    detents?: ({ value: number | string; programmatic?: boolean } | number)[],
  ) {
    return (detents ?? [])
      .map((detent) =>
        typeof detent === "object"
          ? `${detent.value}${detent.programmatic ? " programmatic" : ""}`
          : `${detent}`,
      )
      .join(", ");
  }

  function StandIn({
    children,
    detents,
    index,
    animateContentHeight,
    onIndexChange,
    onCloseRequest,
    closePath,
  }: {
    children?: import("react").ReactNode;
    detents?: (
      { value: number | string; programmatic?: boolean; insets?: { bottom?: number } } | number
    )[];
    index?: number;
    animateContentHeight?: boolean;
    onIndexChange?: (index: number) => void;
    onCloseRequest?: () => void;
    closePath: "modal" | "peek";
  }) {
    const openDetent = detents?.[1];

    return React.createElement(
      View,
      null,
      React.createElement(Text, null, `Detents ${detentSummary(detents)}`),
      React.createElement(Text, null, `Index ${index}`),
      React.createElement(
        Text,
        null,
        `Bottom ${typeof openDetent === "object" ? openDetent?.insets?.bottom : undefined}`,
      ),
      React.createElement(Text, null, `Springs ${animateContentHeight}`),
      children,
      closePath === "modal"
        ? React.createElement(
            React.Fragment,
            null,
            React.createElement(Pressable, {
              accessibilityLabel: "Request close",
              onPress: onCloseRequest,
            }),
            React.createElement(Pressable, {
              accessibilityLabel: "Drag to the closed detent",
              onPress: () => onIndexChange?.(0),
            }),
          )
        : React.createElement(
            React.Fragment,
            null,
            React.createElement(Pressable, {
              accessibilityLabel: "Rest at the peek detent",
              onPress: () => onIndexChange?.(1),
            }),
            React.createElement(Pressable, {
              accessibilityLabel: "Rest at the content detent",
              onPress: () => onIndexChange?.(2),
            }),
          ),
    );
  }

  return {
    ModalBottomSheet: (props: {
      children?: import("react").ReactNode;
      detents?: (
        { value: number | string; programmatic?: boolean; insets?: { bottom?: number } } | number
      )[];
      index?: number;
      animateContentHeight?: boolean;
      onIndexChange?: (index: number) => void;
      onCloseRequest?: () => void;
    }) => React.createElement(StandIn, { ...props, closePath: "modal" }),
    BottomSheet: (props: {
      children?: import("react").ReactNode;
      detents?: (
        { value: number | string; programmatic?: boolean; insets?: { bottom?: number } } | number
      )[];
      index?: number;
      animateContentHeight?: boolean;
      onIndexChange?: (index: number) => void;
    }) => React.createElement(StandIn, { ...props, closePath: "peek" }),
  };
});

afterEach(() => {
  mockKeyboard.open = false;
  mockKeyboard.height = 0;
  mockKeyboardListeners.clear();
});

test("the sheet wrapper renders its children", async () => {
  await renderSheet(
    <Sheet open onClose={jest.fn()}>
      <Text>Widened the shoulder.</Text>
    </Sheet>,
  );

  expect(screen.getByText("Widened the shoulder.")).toBeTruthy();
});

test("the open wrapper sits at the content detent", async () => {
  await renderSheet(
    <Sheet open onClose={jest.fn()}>
      <Text>Widened the shoulder.</Text>
    </Sheet>,
  );

  expect(screen.getByText("Index 1")).toBeTruthy();
});

test("the closed wrapper sits at the closed detent", async () => {
  await renderSheet(
    <Sheet open={false} onClose={jest.fn()}>
      <Text>Widened the shoulder.</Text>
    </Sheet>,
  );

  expect(screen.getByText("Index 0")).toBeTruthy();
});

test("a hidden keyboard leaves the card its floating gap above the safe area", async () => {
  mockKeyboard.height = 320;

  await renderSheet(
    <Sheet open onClose={jest.fn()}>
      <Text>Widened the shoulder.</Text>
    </Sheet>,
  );

  // The home indicator's 34 plus the sheet's 12-point inset.
  expect(screen.getByText("Bottom 46")).toBeTruthy();
});

test("keys that are already up lift the card clear of them", async () => {
  mockKeyboard.open = true;
  mockKeyboard.height = 320;

  await renderSheet(
    <Sheet open onClose={jest.fn()}>
      <Text>Widened the shoulder.</Text>
    </Sheet>,
  );

  // The keyboard replaces the safe area it covers, plus the same 12-point gap.
  expect(screen.getByText("Bottom 332")).toBeTruthy();
});

test("the card starts to rise when the keys start to rise", async () => {
  await renderSheet(
    <Sheet open onClose={jest.fn()}>
      <Text>Widened the shoulder.</Text>
    </Sheet>,
  );
  expect(screen.getByText("Bottom 46")).toBeTruthy();

  await act(() => mockKeyboardListeners.get("keyboardWillShow")?.({ height: 320 }));

  expect(screen.getByText("Bottom 332")).toBeTruthy();
});

test("the card starts to drop when the keys start to leave", async () => {
  mockKeyboard.open = true;
  mockKeyboard.height = 320;

  await renderSheet(
    <Sheet open onClose={jest.fn()}>
      <Text>Widened the shoulder.</Text>
    </Sheet>,
  );
  expect(screen.getByText("Bottom 332")).toBeTruthy();

  // The keys announce their departure as it begins; the card must not wait for
  // them to finish leaving before it lets go of the height they held.
  await act(() => mockKeyboardListeners.get("keyboardWillHide")?.({ height: 0 }));

  expect(screen.getByText("Bottom 46")).toBeTruthy();
});

test("a closed sheet does not listen to the keyboard", async () => {
  await renderSheet(
    <Sheet open={false} onClose={jest.fn()}>
      <Text>Widened the shoulder.</Text>
    </Sheet>,
  );

  // Nothing to lift, and a body that stays built while its card is closed must
  // not re-resolve its detents for keys another screen took.
  expect(mockKeyboardListeners.size).toBe(0);
});

test("a sheet opened while the keys are already up lands at their height at once", async () => {
  const sheet = (open: boolean) => (
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <Sheet open={open} onClose={jest.fn()}>
        <Text>Widened the shoulder.</Text>
      </Sheet>
    </SafeAreaProvider>
  );

  const { rerender } = await render(sheet(false));
  expect(screen.getByText("Bottom 46")).toBeTruthy();

  mockKeyboard.open = true;
  mockKeyboard.height = 320;
  await rerender(sheet(true));

  // The keys are already up, so no event announces them; the open render reads
  // them itself and resolves the detent it will rest at.
  expect(screen.getByText("Bottom 332")).toBeTruthy();
});

test("a closing sheet holds its detents still under the card", async () => {
  const sheet = (open: boolean) => (
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <Sheet open={open} onClose={jest.fn()}>
        <Text>Widened the shoulder.</Text>
      </Sheet>
    </SafeAreaProvider>
  );

  const { rerender } = await render(sheet(true));
  await act(() => mockKeyboardListeners.get("keyboardWillShow")?.({ height: 320 }));
  expect(screen.getByText("Bottom 332")).toBeTruthy();

  // The card is leaving with the keys still up; moving its detents as well
  // would re-anchor the close instead of letting it finish.
  await rerender(sheet(false));

  expect(screen.getByText("Index 0")).toBeTruthy();
  expect(screen.getByText("Bottom 332")).toBeTruthy();

  // The keys leave while the sheet is closed, unnoticed; the next open reads
  // them and starts unlifted.
  mockKeyboard.open = false;
  mockKeyboard.height = 0;
  await rerender(sheet(true));

  expect(screen.getByText("Bottom 46")).toBeTruthy();
});

test("the host springs the card between its heights", async () => {
  await renderSheet(
    <Sheet open onClose={jest.fn()}>
      <Text>Widened the shoulder.</Text>
    </Sheet>,
  );

  expect(screen.getByText("Springs true")).toBeTruthy();
});

test("a close request asks the surface to close", async () => {
  const onClose = jest.fn();

  await renderSheet(
    <Sheet open onClose={onClose}>
      <Text>Widened the shoulder.</Text>
    </Sheet>,
  );
  await userEvent.press(screen.getByLabelText("Request close"));

  expect(onClose).toHaveBeenCalledTimes(1);
});

test("a drag to the closed detent asks the surface to close", async () => {
  const onClose = jest.fn();

  await renderSheet(
    <Sheet open onClose={onClose}>
      <Text>Widened the shoulder.</Text>
    </Sheet>,
  );
  await userEvent.press(screen.getByLabelText("Drag to the closed detent"));

  expect(onClose).toHaveBeenCalledTimes(1);
});

test("a sheet without peek keeps its two detents and its close request", async () => {
  await renderSheet(
    <Sheet open onClose={jest.fn()}>
      <Text>Widened the shoulder.</Text>
    </Sheet>,
  );

  // The bare closed detent is draggable and the modal host keeps its close
  // request, so every sheet that did not ask for peek behaves as it did.
  expect(screen.getByText("Detents 0, content")).toBeTruthy();
  expect(screen.getByLabelText("Request close")).toBeTruthy();
});

test("a peek sheet puts the strip between the closed and content detents", async () => {
  await renderSheet(
    <Sheet open onClose={jest.fn()} peek={{ height: 260, rest: "peek" }}>
      <Text>Listening</Text>
    </Sheet>,
  );

  // Ascending: the closed detent, the strip's measured height, then the
  // content. The closed detent is programmatic, so a drag skips it.
  expect(screen.getByText("Detents 0 programmatic, 260, content")).toBeTruthy();
  expect(screen.queryByLabelText("Request close")).toBeNull();
  expect(screen.queryByLabelText("Drag to the closed detent")).toBeNull();
});

test("a peek sheet rests where its surface's state says", async () => {
  const sheet = (open: boolean, rest: "peek" | "full") => (
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <Sheet open={open} onClose={jest.fn()} peek={{ height: 260, rest }}>
        <Text>Listening</Text>
      </Sheet>
    </SafeAreaProvider>
  );

  const { rerender } = await render(sheet(true, "peek"));
  expect(screen.getByText("Index 1")).toBeTruthy();

  await rerender(sheet(true, "full"));
  expect(screen.getByText("Index 2")).toBeTruthy();

  // Closed is the surface's own reset: the controlled index drops to the
  // programmatic detent even while `rest` still names the last one held.
  await rerender(sheet(false, "full"));
  expect(screen.getByText("Index 0")).toBeTruthy();
});

test("a gesture that ends at the strip reports the peek rest", async () => {
  const onRestChange = jest.fn();

  await renderSheet(
    <Sheet open onClose={jest.fn()} peek={{ height: 260, rest: "full", onRestChange }}>
      <Text>Listening</Text>
    </Sheet>,
  );
  await userEvent.press(screen.getByLabelText("Rest at the peek detent"));

  expect(onRestChange).toHaveBeenCalledWith("peek");
  expect(onRestChange).toHaveBeenCalledTimes(1);
});

test("a gesture that ends at the content reports the full rest", async () => {
  const onRestChange = jest.fn();

  await renderSheet(
    <Sheet open onClose={jest.fn()} peek={{ height: 260, rest: "peek", onRestChange }}>
      <Text>Listening</Text>
    </Sheet>,
  );
  await userEvent.press(screen.getByLabelText("Rest at the content detent"));

  expect(onRestChange).toHaveBeenCalledWith("full");
  expect(onRestChange).toHaveBeenCalledTimes(1);
});

test("the peek strip rides the keys with the card", async () => {
  await renderSheet(
    <Sheet open onClose={jest.fn()} peek={{ height: 260, rest: "peek" }}>
      <Text>Listening</Text>
    </Sheet>,
  );
  // The strip keeps the same floating gap above the home indicator as the
  // content detent: its 34 plus the sheet's 12-point inset.
  expect(screen.getByText("Bottom 46")).toBeTruthy();

  await act(() => mockKeyboardListeners.get("keyboardWillShow")?.({ height: 320 }));

  // The keyboard replaces the safe area it covers, plus the same 12-point gap.
  expect(screen.getByText("Bottom 332")).toBeTruthy();
});

test("a scrolling body keeps the plate around rows that move inside it", async () => {
  await renderSheet(
    <Sheet open onClose={jest.fn()}>
      <SheetBody testID="form-sheet" scroll>
        <Text>Widened the shoulder.</Text>
      </SheetBody>
    </Sheet>,
  );

  const body = screen.getByTestId("form-sheet");
  // The plate is decorative, so it is hidden from the accessibility tree.
  const frame = screen.getByTestId("sheet-frame", { includeHiddenElements: true });

  // The plate stays in the body, outside the rows that scroll.
  expect(body).toContainElement(frame);
  expect(body).toContainElement(screen.getByTestId("sheet-body-scroll"));
  expect(screen.getByText("Widened the shoulder.")).toBeTruthy();
});

test("a scrolling body pins its header and footer outside the rows", async () => {
  await renderSheet(
    <Sheet open onClose={jest.fn()}>
      <SheetBody
        testID="form-sheet"
        scroll
        header={<Text>Sheet title</Text>}
        footer={<Text>Sheet decision</Text>}
      >
        <Text>Widened the shoulder.</Text>
      </SheetBody>
    </Sheet>,
  );

  const rows = screen.getByTestId("sheet-body-scroll");

  expect(rows).toContainElement(screen.getByText("Widened the shoulder."));
  expect(rows).not.toContainElement(screen.getByText("Sheet title"));
  expect(rows).not.toContainElement(screen.getByText("Sheet decision"));
});

test("a body that does not ask to scroll keeps its rows in place", async () => {
  await renderSheet(
    <Sheet open onClose={jest.fn()}>
      <SheetBody testID="form-sheet">
        <Text>Widened the shoulder.</Text>
      </SheetBody>
    </Sheet>,
  );

  expect(screen.queryByTestId("sheet-body-scroll")).toBeNull();
  expect(screen.getByText("Widened the shoulder.")).toBeTruthy();
});

test("a closing sheet puts the keyboard away once the card has settled", async () => {
  jest.useFakeTimers();
  const dismiss = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => {});

  try {
    const sheet = (open: boolean) => (
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <Sheet open={open} onClose={jest.fn()}>
          <Text>Widened the shoulder.</Text>
        </Sheet>
      </SafeAreaProvider>
    );

    const { rerender } = await render(sheet(true));
    await rerender(sheet(false));

    // The card keeps its own turn before the keys are asked to leave.
    expect(dismiss).not.toHaveBeenCalled();

    await act(() => jest.advanceTimersByTime(200));

    expect(dismiss).toHaveBeenCalledTimes(1);
  } finally {
    dismiss.mockRestore();
    jest.useRealTimers();
  }
});

test("a sheet that mounts closed leaves the keyboard alone", async () => {
  jest.useFakeTimers();
  const dismiss = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => {});

  try {
    await renderSheet(
      <Sheet open={false} onClose={jest.fn()}>
        <Text>Widened the shoulder.</Text>
      </Sheet>,
    );

    await act(() => jest.advanceTimersByTime(500));

    expect(dismiss).not.toHaveBeenCalled();
  } finally {
    dismiss.mockRestore();
    jest.useRealTimers();
  }
});
