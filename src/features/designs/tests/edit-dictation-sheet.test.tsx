import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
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

describe("the handoff at first text", () => {
  test("the first text hands the mic to the sheet at full", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();

    expect(screen.getByTestId("dictation-control")).toBeTruthy();
    expect(hostIndex()).toBe(0);
    expect(screen.getByTestId("dictation-waves")).toBeTruthy();

    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByTestId("dictation-sheet")).toBeTruthy());

    expect(screen.queryByTestId("dictation-control")).toBeNull();
    expect(hostIndex()).toBe(2);
    expect(screen.getByText("Listening")).toBeTruthy();
    expect(screen.getByText("0:60")).toBeTruthy();
    expect(screen.getByTestId("dictation-lines")).toHaveTextContent("Bias cut");
  });
});

describe("the footer's two facts", () => {
  test("Keep ends the live run and leaves the strip peeked with the kept text", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Keep" })).toBeTruthy());

    await userEvent.press(screen.getByRole("button", { name: "Keep" }));

    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());
    expect(speech.engineCalls).toContain("stop");
    expect(hostIndex()).toBe(1);
    expect(screen.getByTestId("dictation-control")).toBeTruthy();
    expect(screen.getByTestId("dictation-scroll")).toHaveTextContent("Bias cut");
  });

  test("Clear on a live run cancels it, wipes the text, and closes the sheet", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Clear" })).toBeTruthy());

    await userEvent.press(screen.getByRole("button", { name: "Clear" }));

    await waitFor(() => expect(hostIndex()).toBe(0));
    expect(speech.engineCalls).toContain("cancel");
    expect(screen.getByTestId("dictation-control")).toBeTruthy();
    expect(screen.queryByTestId("dictation-sheet")).toBeNull();
  });

  test("Clear on a settled run closes the sheet without stopping the microphone", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Keep" })).toBeTruthy());
    await userEvent.press(screen.getByRole("button", { name: "Keep" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    const calls = speech.engineCalls.length;

    await userEvent.press(screen.getByRole("button", { name: "Clear" }));

    await waitFor(() => expect(hostIndex()).toBe(0));
    expect(speech.engineCalls).toHaveLength(calls);
    expect(screen.getByTestId("dictation-control")).toBeTruthy();
    expect(screen.queryByTestId("dictation-sheet")).toBeNull();
  });
});

describe("the strip's two moves", () => {
  test("the ✕ peeks the sheet and the run keeps recording", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(hostIndex()).toBe(2));

    await userEvent.press(screen.getByRole("button", { name: "Peek dictation" }));

    expect(hostIndex()).toBe(1);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);

    await hear(speech, { type: "provisional", sliceIndex: 1, text: "in silk" });

    expect(hostIndex()).toBe(1);
    expect(screen.getByTestId("dictation-lines")).toHaveTextContent("Bias cut in silk");
  });

  test("a tap on the peeked strip expands the sheet", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(hostIndex()).toBe(2));
    await userEvent.press(screen.getByRole("button", { name: "Peek dictation" }));

    await userEvent.press(screen.getByTestId("dictation-strip"));

    expect(hostIndex()).toBe(2);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });

  test("the drag that catches the peek fires one light haptic and nothing else in the sheet does", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });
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

    // The ✕, the strip's tap, and both footer actions are silent.
    await userEvent.press(screen.getByRole("button", { name: "Peek dictation" }));
    expect(hostIndex()).toBe(1);
    await userEvent.press(screen.getByTestId("dictation-strip"));
    expect(hostIndex()).toBe(2);
    await userEvent.press(screen.getByRole("button", { name: "Keep" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());
    await userEvent.press(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(hostIndex()).toBe(0));

    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);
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

    expect(screen.getByText("Starting…")).toBeTruthy();
    expectInert();

    await act(async () => openMicrophone());
    await waitFor(() => expect(screen.getByText("Tap to stop")).toBeTruthy());

    expectInert();

    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByTestId("dictation-sheet")).toBeTruthy());

    expectInert();
    expect(screen.getByTestId("dictation-body")).toHaveProp("pointerEvents", "none");
    expect(screen.getByRole("button", { name: "Keep" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Clear" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Peek dictation" })).toBeTruthy();

    // Hold the final settle open so the finalizing phase is observable.
    jest.spyOn(speech.engine, "stop").mockImplementationOnce(() => new Promise<void>(() => {}));
    await userEvent.press(screen.getByRole("button", { name: "Keep" }));

    await waitFor(() => expect(screen.getByText("Transcribing…")).toBeTruthy());
    expectInert();
    expect(screen.getByTestId("dictation-body")).toHaveProp("pointerEvents", "none");

    await hear(speech, { type: "transcript", transcript: TRANSCRIPT });
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expectLive();
    expect(screen.getByTestId("dictation-body")).toHaveProp("pointerEvents", "auto");
    expect(screen.getByRole("button", { name: "Design name" })).toBeTruthy();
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

  test("at settled the mic leaves with the keys while the peeked strip stays", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Keep" })).toBeTruthy());
    await userEvent.press(screen.getByRole("button", { name: "Keep" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(hostIndex()).toBe(1);
    expect(screen.getByTestId("dictation-control")).toBeTruthy();

    await moveKeyboard(true);

    expect(screen.queryByTestId("dictation-control")).toBeNull();
    expect(screen.getByTestId("dictation-sheet")).toBeTruthy();

    await moveKeyboard(false);

    expect(screen.getByTestId("dictation-control")).toBeTruthy();
  });

  test("an editing sheet hides the mic while the settled dictation sheet stays", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Keep" })).toBeTruthy());
    await userEvent.press(screen.getByRole("button", { name: "Keep" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(screen.getByTestId("dictation-control")).toBeTruthy();

    await openRow("Category and collection");

    expect(screen.queryByTestId("dictation-control")).toBeNull();
    expect(screen.getByTestId("dictation-sheet")).toBeTruthy();

    await userEvent.press(screen.getByRole("button", { name: "Close category and collection" }));

    expect(screen.getByTestId("dictation-control")).toBeTruthy();
  });
});

describe("the run's other endings", () => {
  test("backgrounding settles the transcript in memory", async () => {
    const design = newDesign();
    const speech = readySpeech();
    const appState = watchAppState();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut in silk" });

    await act(async () => appState[0]("background"));

    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());
    expect(screen.getByText("Bias cut in silk")).toBeTruthy();
  });

  test("the sixty-second cap settles exactly like Keep", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut in silk" });

    await hear(speech, { type: "limit-reached" });
    await hear(speech, { type: "transcript", transcript: TRANSCRIPT });

    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());
    expect(hostIndex()).toBe(1);
    expect(screen.getByTestId("dictation-control")).toBeTruthy();
    expect(screen.getByTestId("dictation-scroll")).toHaveTextContent("Bias cut in silk");
  });

  test("a dictation writes nothing to the database", async () => {
    const design = newDesign();
    const before = getDesign(database, design.id);
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut in silk" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Keep" })).toBeTruthy());
    await userEvent.press(screen.getByRole("button", { name: "Keep" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(getDesign(database, design.id)).toEqual(before);
    expect(listDesignEvents(database, design.id)).toEqual([]);
  });
});

describe("the append", () => {
  test("the new run's first text expands the sheet again and the second Keep accumulates", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Keep" })).toBeTruthy());
    await userEvent.press(screen.getByRole("button", { name: "Keep" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());
    expect(hostIndex()).toBe(1);

    await userEvent.press(screen.getByTestId("dictation-control"));
    await waitFor(() => expect(screen.getByText("Tap to stop")).toBeTruthy());
    expect(hostIndex()).toBe(1);

    await hear(speech, { type: "provisional", sliceIndex: 0, text: "a wool coat" });
    await waitFor(() => expect(hostIndex()).toBe(2));

    expect(screen.getByTestId("dictation-lines")).toHaveTextContent("Bias cut a wool coat");

    await userEvent.press(screen.getByRole("button", { name: "Keep" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(hostIndex()).toBe(1);
    expect(screen.getByTestId("dictation-scroll")).toHaveTextContent("Bias cut a wool coat");
  });
});
