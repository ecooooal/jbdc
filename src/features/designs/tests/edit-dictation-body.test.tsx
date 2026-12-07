/**
 * Edit's rendered dictation body: the finals and nothing else, the waveform's
 * next-sentence slot, each final's arrival, the tail follow, and the sheet's
 * rise on a first final. The rules live with the reducer; this suite covers
 * what a renderer can see, including the ScrollView's imperative follow through
 * the renderer's fiber handle.
 */
import { fireEvent, screen, userEvent, waitFor, within } from "@testing-library/react-native";
import { StyleSheet, type ScrollViewInstance } from "react-native";
import { TRANSCRIPT } from "./dictation-fixtures";
import { newDesign, setupEditDesignFixtures } from "./edit-design-screen-fixtures";
import {
  hear,
  mockKeyboard,
  mockKeyboardListeners,
  openDictation,
  readySpeech,
  resetKeyboard,
  startRecording,
} from "./edit-dictation-fixtures";

// The controller is native; the sheet only asks whether the keys are up and
// lets it announce their lead edge, so the stand-in answers both.
jest.mock("react-native-keyboard-controller", () => {
  const { ScrollView, View } = jest.requireActual<typeof import("react-native")>("react-native");

  return {
    KeyboardProvider: View,
    KeyboardAwareScrollView: ScrollView,
    KeyboardEvents: {
      addListener: (name: string, listener: (event: { height: number }) => void) => {
        const listeners = mockKeyboardListeners.get(name) ?? [];

        listeners.push(listener);
        mockKeyboardListeners.set(name, listeners);

        return {
          remove: () => {
            const current = mockKeyboardListeners.get(name) ?? [];
            const index = current.indexOf(listener);

            if (index >= 0) current.splice(index, 1);
          },
        };
      },
    },
    KeyboardController: {
      isVisible: () => mockKeyboard.visible,
      state: () => ({ height: mockKeyboard.height }),
    },
  };
});

jest.mock("@/shared/lib/dictation-flag", () => ({ DICTATION_ENABLED: true }));
jest.mock("expo-router", () => jest.requireActual("./edit-router-mock"));

setupEditDesignFixtures();

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "log").mockImplementation();
});

afterEach(() => {
  jest.restoreAllMocks();
  setReducedMotion(false);
  resetKeyboard();
});

/**
 * The reanimated stand-in's reduce-motion switch: the setup mock reads this
 * global, so a suite sets it before mounting and restores it afterwards.
 */
function setReducedMotion(reduced: boolean): void {
  (globalThis as { __reducedMotion?: boolean }).__reducedMotion = reduced;
}

/** The inline host's controlled index: 0 closed, 1 peek, 2 full. */
function hostIndex(): number {
  return screen.getByTestId("bottom-sheet-host").props.index;
}

/**
 * Renderer escape hatch: RNTL 14 exposes no `UNSAFE_*` query and no public
 * instance access, so the only handle on the ScrollView's imperative
 * `scrollToEnd` is the fiber's `stateNode`. Climb from the host node to the
 * first ancestor that owns the method.
 */
function scrollViewInstance(node = screen.getByTestId("dictation-scroll")): ScrollViewInstance {
  let fiber = node.unstable_fiber;

  while (fiber !== null) {
    if (isScrollViewInstance(fiber.stateNode)) return fiber.stateNode;

    fiber = fiber.return;
  }

  throw new Error("no ScrollView instance above dictation-scroll");
}

function isScrollViewInstance(node: unknown): node is ScrollViewInstance {
  return (
    typeof node === "object" &&
    node !== null &&
    typeof (node as { scrollToEnd?: unknown }).scrollToEnd === "function"
  );
}

/** The waveform is hidden from assistive technologies, so its queries include them. */
function waveform() {
  return screen.getByTestId("dictation-waveform", { includeHiddenElements: true });
}

/** Renders Edit and drives one live run to its first final. */
async function openWithFinal() {
  const design = newDesign();
  const speech = readySpeech();

  await openDictation(speech, design.id);
  await startRecording();
  await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
  await waitFor(() => expect(screen.getByTestId("dictation-sheet")).toBeTruthy());

  return speech;
}

describe("the body's text", () => {
  test("a draft's words never reach the body", async () => {
    const speech = await openWithFinal();

    await hear(speech, { type: "provisional", sliceIndex: 1, text: "wrong provisional words" });

    const finals = screen.getAllByTestId("dictation-final");

    expect(finals).toHaveLength(1);
    expect(finals[0]).toHaveTextContent("Bias cut");
    expect(screen.getByTestId("dictation-body")).not.toHaveTextContent("wrong");
  });

  test("each final is its own block, and an append run's finals ride under the kept text", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    await hear(speech, { type: "slice-settled", sliceIndex: 1, text: "in silk" });

    const blocks = screen.getAllByTestId("dictation-final");

    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toHaveTextContent("Bias cut");
    expect(blocks[1]).toHaveTextContent("in silk");

    await userEvent.press(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    await userEvent.press(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(screen.getByText("Listening")).toBeTruthy());
    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "a wool coat" });

    const lines = screen.getByTestId("dictation-lines");

    expect(within(lines).getByText("Bias cut in silk")).toBeTruthy();
    expect(within(lines).getByTestId("dictation-final")).toHaveTextContent("a wool coat");
  });
});

describe("the waveform", () => {
  test("it holds the next-sentence slot while the run is live", async () => {
    const speech = await openWithFinal();

    const lines = screen.getByTestId("dictation-lines");
    const order = within(lines)
      .getAllByTestId(/^dictation-(final|waveform)$/, { includeHiddenElements: true })
      .map((node) => node.props.testID);

    expect(order).toEqual(["dictation-final", "dictation-waveform"]);
    expect(
      within(waveform()).getAllByTestId("dictation-waveform-bar", {
        includeHiddenElements: true,
      }),
    ).toHaveLength(4);

    await hear(speech, { type: "provisional", sliceIndex: 1, text: "in" });

    expect(waveform()).toBeTruthy();

    jest.spyOn(speech.engine, "stop").mockImplementationOnce(() => new Promise<void>(() => {}));
    await userEvent.press(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(screen.getByText("Transcribing…")).toBeTruthy());

    expect(screen.queryByTestId("dictation-waveform", { includeHiddenElements: true })).toBeNull();

    await hear(speech, { type: "transcript", transcript: TRANSCRIPT });
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(screen.queryByTestId("dictation-waveform", { includeHiddenElements: true })).toBeNull();
  });

  test("it is hidden from assistive technologies", async () => {
    await openWithFinal();

    const mark = waveform();

    expect(mark).toHaveProp("accessibilityElementsHidden", true);
    expect(mark).toHaveProp("importantForAccessibility", "no");
    expect(mark).toHaveProp("accessible", false);
  });

  test("reduced motion keeps a still Sage mark", async () => {
    setReducedMotion(true);

    await openWithFinal();

    const bars = screen.getAllByTestId("dictation-waveform-bar", { includeHiddenElements: true });

    expect(bars).toHaveLength(4);

    for (const bar of bars) {
      expect(StyleSheet.flatten(bar.props.style)?.animationName).toBeUndefined();
      expect(bar.props.className).toContain("bg-secondary");
    }
  });
});

describe("the finals' arrival", () => {
  test("each final arrives with an entering animation", async () => {
    await openWithFinal();

    expect(screen.getByTestId("dictation-final").props.entering).toBeDefined();
  });
});

describe("the tail follow", () => {
  test("the body follows its tail while live and a scroll up suspends it", async () => {
    const speech = await openWithFinal();
    const host = screen.getByTestId("dictation-scroll");
    const scrollToEnd = jest
      .spyOn(scrollViewInstance(host), "scrollToEnd")
      .mockImplementation(() => {});

    await fireEvent(host, "contentSizeChange", 320, 480);

    expect(scrollToEnd).toHaveBeenCalledTimes(1);
    expect(scrollToEnd).toHaveBeenLastCalledWith({ animated: true });

    await fireEvent.scroll(host, {
      nativeEvent: {
        contentOffset: { x: 0, y: 0 },
        contentSize: { width: 320, height: 480 },
        layoutMeasurement: { width: 320, height: 80 },
      },
    });
    await hear(speech, { type: "slice-settled", sliceIndex: 1, text: "in silk" });
    await fireEvent(host, "contentSizeChange", 320, 520);

    expect(scrollToEnd).toHaveBeenCalledTimes(1);

    await fireEvent.scroll(host, {
      nativeEvent: {
        contentOffset: { x: 0, y: 440 },
        contentSize: { width: 320, height: 520 },
        layoutMeasurement: { width: 320, height: 80 },
      },
    });
    await hear(speech, { type: "slice-settled", sliceIndex: 2, text: "a wool coat" });
    await fireEvent(host, "contentSizeChange", 320, 560);

    expect(scrollToEnd).toHaveBeenCalledTimes(2);
    expect(scrollToEnd).toHaveBeenLastCalledWith({ animated: true });
  });

  test("reduced motion scrolls the follow without animation", async () => {
    setReducedMotion(true);

    await openWithFinal();

    const host = screen.getByTestId("dictation-scroll");
    const scrollToEnd = jest
      .spyOn(scrollViewInstance(host), "scrollToEnd")
      .mockImplementation(() => {});

    await fireEvent(host, "contentSizeChange", 320, 480);

    expect(scrollToEnd).toHaveBeenCalledTimes(1);
    expect(scrollToEnd).toHaveBeenLastCalledWith({ animated: false });
  });
});

describe("the sheet's rise", () => {
  test("a Stop that settles from drafts alone still rests the sheet peeked", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });

    // No final ever arrives; the fake's own stop() builds the transcript from
    // the draft, and the sheet must still land where its text and footer live.
    await userEvent.press(screen.getByTestId("dictation-control"));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(hostIndex()).toBe(1);
    expect(screen.queryByTestId("dictation-control")).toBeNull();
    expect(screen.getByTestId("dictation-scroll")).toHaveTextContent("Bias cut");
    expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Clear" })).toBeTruthy();
  });

  test("a Stop before the first final still settles into a peeked sheet", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();

    jest.spyOn(speech.engine, "stop").mockImplementationOnce(() => new Promise<void>(() => {}));
    await userEvent.press(screen.getByTestId("dictation-control"));
    // The dock is the only place that says this while no sheet holds text.
    await waitFor(() => expect(screen.getByRole("button", { name: "Transcribing…" })).toBeTruthy());

    expect(hostIndex()).toBe(0);

    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias" });
    await waitFor(() => expect(hostIndex()).toBe(1));

    expect(screen.queryByTestId("dictation-control")).toBeNull();

    await hear(speech, { type: "transcript", transcript: TRANSCRIPT });
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(screen.getByTestId("dictation-scroll")).toHaveTextContent(TRANSCRIPT.text);
  });

  test("an append run's first final rises the peeked sheet to full", async () => {
    const speech = await openWithFinal();

    await userEvent.press(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());
    expect(hostIndex()).toBe(2);

    await userEvent.press(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(screen.getByText("Listening")).toBeTruthy());
    await userEvent.press(screen.getByRole("button", { name: "Peek dictation" }));
    expect(hostIndex()).toBe(1);

    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "a wool coat" });

    expect(hostIndex()).toBe(2);
  });
});
