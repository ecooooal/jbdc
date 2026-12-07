import { act, screen, userEvent, waitFor, within } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { getDesign } from "@/features/designs";
import { listDesignEvents } from "@/features/history";
import { TRANSCRIPT } from "./dictation-fixtures";
import {
  database,
  newDesign,
  openRow,
  setupEditDesignFixtures,
} from "./edit-design-screen-fixtures";
import {
  hear,
  mockKeyboard,
  mockKeyboardListeners,
  moveKeyboard,
  openDictation,
  readySpeech,
  resetKeyboard,
  startRecording,
  watchAppState,
} from "./edit-dictation-fixtures";

// The controller is native; the sheet and the control only ask whether the
// keys are up and let it announce their lead edge, so the stand-in answers both.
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
  resetKeyboard();
});

/** The inline host's controlled index: 0 closed, 1 peek, 2 full. */
function hostIndex(): number {
  return screen.getByTestId("bottom-sheet-host").props.index;
}

/** The header, the diagnostics strip, and the form, all out of reach. */
function expectInert(): void {
  for (const testID of ["edit-header", "diagnostics-gate", "edit-form"]) {
    expect(screen.getByTestId(testID, { includeHiddenElements: true })).toHaveProp(
      "pointerEvents",
      "none",
    );
  }

  const form = screen.getByTestId("edit-form", { includeHiddenElements: true });

  expect(form).toHaveProp("scrollEnabled", false);
  expect(form).toHaveProp("accessibilityElementsHidden", true);
}

/** The same three surfaces reachable again. */
function expectLive(): void {
  for (const testID of ["edit-header", "diagnostics-gate", "edit-form"]) {
    expect(screen.getByTestId(testID, { includeHiddenElements: true })).toHaveProp(
      "pointerEvents",
      "auto",
    );
  }

  const form = screen.getByTestId("edit-form", { includeHiddenElements: true });

  expect(form).toHaveProp("scrollEnabled", true);
  expect(form).toHaveProp("accessibilityElementsHidden", false);
}

describe("the tap's handoff", () => {
  test("the tap opens the sheet full and Listening, and the first final keeps it there", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);

    await userEvent.press(screen.getByTestId("dictation-control"));
    await waitFor(() => expect(screen.getByTestId("dictation-sheet")).toBeTruthy());

    expect(hostIndex()).toBe(2);
    expect(screen.getByText("Listening")).toBeTruthy();
    expect(screen.getByTestId("dictation-progress", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByText(/^\d:\d{2}$/)).toBeNull();
    expect(screen.queryByTestId("dictation-control")).toBeNull();

    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });

    expect(hostIndex()).toBe(2);
    expect(screen.getByText("Listening")).toBeTruthy();
    expect(screen.getByTestId("dictation-lines")).toHaveTextContent("Bias cut");
  });
});

describe("the footer's composition", () => {
  test("Stop alone while the run holds a final, and nothing while the finals settle", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();

    // The tap's run already carries its Stop, before any final arrives.
    expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy();

    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy());

    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();

    // Hold the final settle open so the finalizing phase is observable.
    jest.spyOn(speech.engine, "stop").mockImplementationOnce(() => new Promise<void>(() => {}));
    await userEvent.press(screen.getByRole("button", { name: "Stop" }));

    await waitFor(() => expect(screen.getByText("Transcribing…")).toBeTruthy());
    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();

    await hear(speech, { type: "transcript", transcript: TRANSCRIPT });
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Clear" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
  });

  test("Continue at settled appends beneath the kept text and its first final expands again", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy());
    await userEvent.press(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());
    expect(hostIndex()).toBe(2);

    await userEvent.press(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(screen.getByText("Listening")).toBeTruthy());

    expect(screen.getByTestId("dictation-progress", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByText(/^\d:\d{2}$/)).toBeNull();

    await userEvent.press(screen.getByRole("button", { name: "Peek dictation" }));
    expect(hostIndex()).toBe(1);

    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "a wool coat" });
    await waitFor(() => expect(hostIndex()).toBe(2));

    const lines = screen.getByTestId("dictation-lines");

    expect(within(lines).getByText("Bias cut")).toBeTruthy();
    expect(within(lines).getByTestId("dictation-final")).toHaveTextContent("a wool coat");

    await userEvent.press(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(hostIndex()).toBe(2);
    expect(screen.getByTestId("dictation-scroll")).toHaveTextContent("Bias cut a wool coat");
  });

  test("Clear waits for settled and only Clear brings the mic back", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy());

    expect(screen.queryByTestId("dictation-control")).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();

    await userEvent.press(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(screen.queryByTestId("dictation-control")).toBeNull();

    const calls = speech.engineCalls.length;

    await userEvent.press(screen.getByRole("button", { name: "Clear" }));

    await waitFor(() => expect(hostIndex()).toBe(0));
    expect(speech.engineCalls).toHaveLength(calls);
    expect(screen.getByTestId("dictation-control")).toBeTruthy();
    expect(screen.queryByTestId("dictation-sheet")).toBeNull();
  });

  test("a silent Continue run stays at its detent with Nothing heard and the kept text intact", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy());
    await userEvent.press(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    await userEvent.press(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(screen.getByText("Listening")).toBeTruthy());
    await userEvent.press(screen.getByRole("button", { name: "Stop" }));

    await waitFor(() => expect(screen.getByText("Nothing heard")).toBeTruthy());
    expect(hostIndex()).toBe(2);
    expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Clear" })).toBeTruthy();
    expect(screen.getByTestId("dictation-scroll")).toHaveTextContent("Bias cut");

    await userEvent.press(screen.getByRole("button", { name: "Peek dictation" }));
    expect(hostIndex()).toBe(1);

    await userEvent.press(screen.getByTestId("dictation-strip"));

    expect(hostIndex()).toBe(2);
    expect(screen.getByTestId("dictation-scroll")).toHaveTextContent("Bias cut");
  });
});

describe("the strip's moves", () => {
  test("the chevron peeks the sheet and the run keeps recording", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(hostIndex()).toBe(2));

    expect(screen.getByTestId("dictation-chevron", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Peek dictation" })).toBeTruthy();

    await userEvent.press(screen.getByRole("button", { name: "Peek dictation" }));

    expect(hostIndex()).toBe(1);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);

    await hear(speech, { type: "slice-settled", sliceIndex: 1, text: "in silk" });

    expect(hostIndex()).toBe(1);

    const finals = screen.getAllByTestId("dictation-final");

    expect(finals[0]).toHaveTextContent("Bias cut");
    expect(finals[1]).toHaveTextContent("in silk");
  });

  test("the strip is one toggle: Peek dictation at full, Expand dictation at peek", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(hostIndex()).toBe(2));

    await userEvent.press(screen.getByRole("button", { name: "Peek dictation" }));
    expect(hostIndex()).toBe(1);
    expect(screen.getByRole("button", { name: "Expand dictation" })).toBeTruthy();

    await userEvent.press(screen.getByRole("button", { name: "Expand dictation" }));
    expect(hostIndex()).toBe(2);
    expect(screen.getByRole("button", { name: "Peek dictation" })).toBeTruthy();
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });

  test("the drag that catches the peek fires one light haptic and nothing else in the sheet does", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(hostIndex()).toBe(2));

    // One Light for the mic's tap; the sheet has not answered yet.
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);

    await act(async () => screen.getByTestId("bottom-sheet-host").props.onIndexChange(1));

    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);
    expect(Haptics.impactAsync).toHaveBeenLastCalledWith(Haptics.ImpactFeedbackStyle.Light);
    expect(hostIndex()).toBe(1);

    await act(async () => screen.getByTestId("bottom-sheet-host").props.onIndexChange(2));

    expect(hostIndex()).toBe(2);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);

    // The chevron, the strip's tap, and both footer actions are silent.
    await userEvent.press(screen.getByRole("button", { name: "Peek dictation" }));
    expect(hostIndex()).toBe(1);
    await userEvent.press(screen.getByTestId("dictation-strip"));
    expect(hostIndex()).toBe(2);
    await userEvent.press(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());
    await userEvent.press(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(hostIndex()).toBe(0));

    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);
  });
});

describe("the listening glyph", () => {
  test("the Sage mic rides Listening from the tap through the peek, and no other line", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);

    // Hold the engine's start open so the activating frame is observable.
    let openMicrophone!: () => void;
    jest.spyOn(speech.engine, "start").mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          openMicrophone = resolve;
        }),
    );

    await userEvent.press(screen.getByTestId("dictation-control"));
    await waitFor(() => expect(screen.getByTestId("dictation-sheet")).toBeTruthy());

    // The glyph rides the head's Listening at once, before the engine reports
    // the microphone open.
    expect(screen.getByText("Listening")).toBeTruthy();
    expect(
      screen.getByTestId("dictation-live-glyph", { includeHiddenElements: true }),
    ).toBeTruthy();

    await act(async () => openMicrophone());

    expect(
      screen.getByTestId("dictation-live-glyph", { includeHiddenElements: true }),
    ).toBeTruthy();

    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByTestId("dictation-final")).toBeTruthy());

    expect(screen.getByText("Listening")).toBeTruthy();

    await userEvent.press(screen.getByRole("button", { name: "Peek dictation" }));

    expect(
      screen.getByTestId("dictation-live-glyph", { includeHiddenElements: true }),
    ).toBeTruthy();

    // Stop lives in the footer, which the peek strip does not carry.
    await userEvent.press(screen.getByTestId("dictation-strip"));
    jest.spyOn(speech.engine, "stop").mockImplementationOnce(() => new Promise<void>(() => {}));
    await userEvent.press(screen.getByRole("button", { name: "Stop" }));

    await waitFor(() => expect(screen.getByText("Transcribing…")).toBeTruthy());
    expect(
      screen.queryByTestId("dictation-live-glyph", { includeHiddenElements: true }),
    ).toBeNull();

    await hear(speech, { type: "transcript", transcript: TRANSCRIPT });
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(
      screen.queryByTestId("dictation-live-glyph", { includeHiddenElements: true }),
    ).toBeNull();
  });
});

describe("the widened inertness", () => {
  test("the form is inert through activating, listening, and finalizing, and live again at settled", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);

    let openMicrophone!: () => void;
    jest.spyOn(speech.engine, "start").mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          openMicrophone = resolve;
        }),
    );

    await userEvent.press(screen.getByTestId("dictation-control"));

    // The tap opens the sheet at full before the engine reports open, so the
    // head already says Listening, the footer already carries Stop, and the mic
    // caption has no "Starting…" or "Tap to stop" line to show.
    expect(screen.getByTestId("dictation-sheet")).toBeTruthy();
    expect(hostIndex()).toBe(2);
    expect(screen.getByText("Listening")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy();
    expect(screen.queryByText("Starting…", { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByText("Tap to stop", { includeHiddenElements: true })).toBeNull();
    expectInert();

    await act(async () => openMicrophone());
    await waitFor(() =>
      expect(
        screen.getByTestId("dictation-live-glyph", { includeHiddenElements: true }),
      ).toBeTruthy(),
    );

    expectInert();

    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByTestId("dictation-sheet")).toBeTruthy());

    expectInert();
    expect(screen.getByTestId("dictation-body")).toHaveProp("pointerEvents", "auto");
    expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
    expect(screen.getByRole("button", { name: "Peek dictation" })).toBeTruthy();

    // Hold the final settle open so the finalizing phase is observable.
    jest.spyOn(speech.engine, "stop").mockImplementationOnce(() => new Promise<void>(() => {}));
    await userEvent.press(screen.getByRole("button", { name: "Stop" }));

    await waitFor(() => expect(screen.getByText("Transcribing…")).toBeTruthy());
    expectInert();
    expect(screen.getByTestId("dictation-body")).toHaveProp("pointerEvents", "auto");

    await hear(speech, { type: "transcript", transcript: TRANSCRIPT });
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expectLive();
    expect(screen.getByTestId("dictation-body")).toHaveProp("pointerEvents", "auto");
    expect(screen.getByRole("button", { name: "Design name" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Clear" })).toBeTruthy();
  });
});

describe("the mic and the keys", () => {
  test("at idle the mic leaves with the keys and returns on dismiss", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    expect(screen.getByTestId("dictation-control")).toBeTruthy();

    await moveKeyboard(true);

    expect(screen.queryByTestId("dictation-control")).toBeNull();

    await moveKeyboard(false);

    expect(screen.getByTestId("dictation-control")).toBeTruthy();
  });

  test("at settled the peeked strip stays while the keys are up", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy());
    await userEvent.press(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    await userEvent.press(screen.getByRole("button", { name: "Peek dictation" }));
    expect(hostIndex()).toBe(1);

    await moveKeyboard(true);

    expect(screen.getByTestId("dictation-sheet")).toBeTruthy();
    expect(hostIndex()).toBe(1);
  });

  test("a settled dictation sheet stays while an editing sheet opens", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy());
    await userEvent.press(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(screen.queryByTestId("dictation-control")).toBeNull();

    await openRow("Category and collection");

    expect(screen.getByTestId("dictation-sheet")).toBeTruthy();

    await userEvent.press(screen.getByRole("button", { name: "Close category and collection" }));

    expect(screen.getByTestId("dictation-sheet")).toBeTruthy();
    expect(screen.queryByTestId("dictation-control")).toBeNull();
  });
});

describe("the run's other endings", () => {
  test("backgrounding settles the transcript in memory", async () => {
    const design = newDesign();
    const speech = readySpeech();
    const appState = watchAppState();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut in silk" });

    await act(async () => appState[0]("background"));

    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());
    expect(hostIndex()).toBe(1);
    expect(screen.queryByTestId("dictation-control")).toBeNull();
    expect(screen.getByText("Bias cut in silk")).toBeTruthy();
  });

  test("the sixty-second cap settles exactly like Stop", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut in silk" });

    await hear(speech, { type: "limit-reached" });
    await hear(speech, { type: "transcript", transcript: TRANSCRIPT });

    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());
    expect(hostIndex()).toBe(2);
    expect(screen.queryByTestId("dictation-control")).toBeNull();
    expect(screen.getByTestId("dictation-scroll")).toHaveTextContent("Bias cut in silk");
  });

  test("a dictation writes nothing to the database", async () => {
    const design = newDesign();
    const before = getDesign(database, design.id);
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut in silk" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy());
    await userEvent.press(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(getDesign(database, design.id)).toEqual(before);
    expect(listDesignEvents(database, design.id)).toEqual([]);
  });
});
