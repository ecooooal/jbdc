import { act, fireEvent, screen, userEvent, waitFor } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { AppState, Dimensions, Linking } from "react-native";
import { getDesign } from "@/features/designs";
import { listDesignEvents } from "@/features/history";
import type { Speech } from "@/features/speech";
import { createFakeSpeech, type FakeSpeech } from "@/features/speech/testing";
import {
  database,
  newDesign,
  openRow,
  renderEdit,
  setupEditDesignFixtures,
} from "./edit-design-screen-fixtures";

type KeyboardListener = (event: { height: number }) => void;

/** The keyboard the stand-in controller reports and the listeners it keeps. */
const mockKeyboard = { visible: false, height: 0 };
const mockKeyboardListeners = new Map<string, KeyboardListener>();

// The controller is native; the screen only asks whether the keys are up and
// lets it announce their lead edge, so the stand-in answers both.
jest.mock("react-native-keyboard-controller", () => {
  const { ScrollView, View } = jest.requireActual<typeof import("react-native")>("react-native");

  return {
    KeyboardProvider: View,
    KeyboardAwareScrollView: ScrollView,
    KeyboardEvents: {
      addListener: (name: string, listener: KeyboardListener) => {
        mockKeyboardListeners.set(name, listener);

        return { remove: () => mockKeyboardListeners.delete(name) };
      },
    },
    KeyboardController: {
      isVisible: () => mockKeyboard.visible,
      state: () => ({ height: mockKeyboard.height }),
    },
  };
});

// The dictation surface exists only in the flag build; these suites render
// that build against the fake speech object.
jest.mock("@/shared/lib/dictation-flag", () => ({ DICTATION_ENABLED: true }));
jest.mock("expo-router", () => jest.requireActual("./edit-router-mock"));

setupEditDesignFixtures();

beforeEach(() => {
  jest.clearAllMocks();
  // Every run logs one structured line; this suite only keeps it out of the
  // test output. The diagnostics suite reads the line itself.
  jest.spyOn(console, "log").mockImplementation();
});

afterEach(() => {
  jest.restoreAllMocks();
  setReducedMotion(false);
  mockKeyboard.visible = false;
  mockKeyboardListeners.clear();
});

/**
 * The reanimated stand-in's reduce-motion switch: the setup mock reads this
 * global, so a suite sets it before mounting and restores it afterwards.
 */
function setReducedMotion(reduced: boolean): void {
  (globalThis as { __reducedMotion?: boolean }).__reducedMotion = reduced;
}

/** A fake whose Voice Feature is downloaded and whose microphone is granted. */
function readySpeech(): FakeSpeech {
  return createFakeSpeech({ readiness: { status: "ready" } });
}

/** Renders Edit, lets the readiness read and permission request settle, and returns the fake. */
async function openDictation(speech: Speech, designId: string) {
  const view = await renderEdit(designId, { speech });

  // The disk read, the permission request, and the prepare are microtasks.
  await act(async () => {});
  await act(async () => {});

  return view;
}

/** Presses the one control and waits for the microphone to report open. */
async function startRecording() {
  await userEvent.press(screen.getByTestId("dictation-control"));
  await waitFor(() => expect(screen.getByText("Listening")).toBeTruthy());
}

/** Reports one engine fact, the way the real subscription carries it. */
async function hear(speech: FakeSpeech, event: Parameters<FakeSpeech["emit"]>[0]) {
  await act(async () => {
    speech.emit(event);
  });
}

/** Moves the stand-in keyboard and lets every screen listener hear it. */
async function moveKeyboard(visible: boolean) {
  mockKeyboard.visible = visible;
  await act(async () => {
    mockKeyboardListeners.get(visible ? "keyboardWillShow" : "keyboardWillHide")?.({
      height: 300,
    });
  });
}

/** Keeps the screen's AppState listeners so a test can background the app. */
function watchAppState() {
  const listeners: ((status: string) => void)[] = [];

  jest.spyOn(AppState, "addEventListener").mockImplementation(((
    _type: string,
    handler: (status: string) => void,
  ) => {
    listeners.push(handler);

    return { remove: jest.fn() };
  }) as never);

  return listeners;
}

describe("dictating on Edit", () => {
  test("the floating control starts the recording and the band listens", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();

    expect(screen.getByTestId("dictation-band")).toBeTruthy();
    expect(screen.getByTestId("dictation-control")).toBeTruthy();
    expect(speech.engineCalls).toEqual(["request-permission", "prepare", "start"]);
  });

  test("live drafts accumulate in the band and the second press settles the text", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();

    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });
    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    await hear(speech, { type: "provisional", sliceIndex: 1, text: "in silk" });

    expect(screen.getByTestId("dictation-lines")).toHaveTextContent("Bias cut in silk");

    await userEvent.press(screen.getByTestId("dictation-control"));

    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());
    expect(screen.getByText("Bias cut in silk")).toBeTruthy();
    expect(speech.engineCalls).toEqual(["request-permission", "prepare", "start", "stop"]);
  });

  test("the settled paragraph grows to eight lines and starts its scroll at the top", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut in silk" });
    await userEvent.press(screen.getByTestId("dictation-control"));

    await waitFor(() => expect(screen.getByTestId("dictation-scroll")).toBeTruthy());

    const scroll = screen.getByTestId("dictation-scroll");
    const { fontScale } = Dimensions.get("window");

    expect(scroll).toHaveProp("contentOffset", { x: 0, y: 0 });
    expect(scroll).toHaveStyle({ maxHeight: 20 * 8 * fontScale });
    expect(scroll).toHaveTextContent("Bias cut in silk");
  });

  test("a dictation writes nothing to the database", async () => {
    const design = newDesign();
    const before = getDesign(database, design.id);
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut in silk" });
    await userEvent.press(screen.getByTestId("dictation-control"));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(getDesign(database, design.id)).toEqual(before);
    expect(listDesignEvents(database, design.id)).toEqual([]);
  });
});

describe("dictating while Edit is busy elsewhere", () => {
  test("the form and band body are inert while listening, leaving the control and the ✕", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });

    expect(screen.getByTestId("edit-header", { includeHiddenElements: true })).toHaveProp(
      "pointerEvents",
      "none",
    );
    expect(screen.getByTestId("edit-form", { includeHiddenElements: true })).toHaveProp(
      "pointerEvents",
      "none",
    );
    expect(screen.getByTestId("edit-form", { includeHiddenElements: true })).toHaveProp(
      "scrollEnabled",
      false,
    );
    expect(screen.getByTestId("edit-form", { includeHiddenElements: true })).toHaveProp(
      "accessibilityElementsHidden",
      true,
    );
    expect(screen.getByTestId("dictation-body")).toHaveProp("pointerEvents", "none");
    expect(screen.queryByRole("button", { name: "Design name" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Back to design" })).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(2);

    await userEvent.press(screen.getByTestId("dictation-clear"));

    expect(speech.engineCalls).toContain("cancel");
    expect(screen.queryByTestId("dictation-band")).toBeNull();
    expect(screen.getByTestId("edit-form")).toHaveProp("scrollEnabled", true);
    expect(screen.getByTestId("edit-form")).toHaveProp("pointerEvents", "auto");
  });

  test("the resting control hides with the keyboard and returns on dismiss", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    expect(screen.getByTestId("dictation-control")).toBeTruthy();

    await moveKeyboard(true);

    expect(screen.queryByTestId("dictation-control")).toBeNull();

    await moveKeyboard(false);

    expect(screen.getByTestId("dictation-control")).toBeTruthy();
  });

  test("the mount read hides the resting control when the keys are already up", async () => {
    const design = newDesign();
    const speech = readySpeech();

    // The effect's timing is not observable here: this covers the reading,
    // not the painted frame.
    mockKeyboard.visible = true;
    await openDictation(speech, design.id);

    expect(screen.queryByTestId("dictation-control")).toBeNull();
  });

  test("the settled band hides with the keyboard and returns on dismiss", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut in silk" });
    await userEvent.press(screen.getByTestId("dictation-control"));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    await moveKeyboard(true);

    expect(screen.queryByTestId("dictation-band")).toBeNull();

    await moveKeyboard(false);

    expect(screen.getByTestId("dictation-band")).toBeTruthy();
    expect(screen.getByText("Bias cut in silk")).toBeTruthy();
  });

  test("an open sheet hides the control while the settled band stays", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut in silk" });
    await userEvent.press(screen.getByTestId("dictation-control"));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(screen.getByTestId("dictation-control")).toBeTruthy();

    await openRow("Category and collection");

    expect(screen.queryByTestId("dictation-control")).toBeNull();
    expect(screen.getByTestId("dictation-band")).toBeTruthy();

    await userEvent.press(screen.getByRole("button", { name: "Close category and collection" }));

    expect(screen.getByTestId("dictation-control")).toBeTruthy();
    expect(screen.getByTestId("dictation-band")).toBeTruthy();
  });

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

  test("leaving Edit stops the microphone, releases the services, and writes nothing", async () => {
    const design = newDesign();
    const before = getDesign(database, design.id);
    const speech = readySpeech();
    const view = await openDictation(speech, design.id);

    await startRecording();
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });

    await act(async () => {
      view.unmount();
    });

    expect(speech.engineCalls).toContain("cancel");
    expect(speech.engineCalls).toContain("release");
    expect(getDesign(database, design.id)).toEqual(before);
    expect(listDesignEvents(database, design.id)).toEqual([]);
  });
});

describe("the unavailable captions", () => {
  test("missing models never ask for the microphone and open the Voice Feature screen", async () => {
    const design = newDesign();
    const speech = createFakeSpeech({
      readiness: { status: "not-downloaded", resumableBytes: 0 },
    });

    await openDictation(speech, design.id);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Voice not ready" })).toBeTruthy(),
    );

    expect(speech.engineCalls).not.toContain("request-permission");
    expect(speech.engineCalls).not.toContain("prepare");

    await userEvent.press(screen.getByRole("button", { name: "Voice not ready" }));

    expect(router.push).toHaveBeenCalledWith("/voice-feature");
    expect(speech.engineCalls).not.toContain("start");
  });

  test("a denied microphone says Microphone off and opens the system settings", async () => {
    const design = newDesign();
    const speech = createFakeSpeech({
      readiness: { status: "ready" },
      permission: "denied",
    });
    const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue();

    await openDictation(speech, design.id);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Microphone off" })).toBeTruthy(),
    );

    await userEvent.press(screen.getByRole("button", { name: "Microphone off" }));

    expect(openSettings).toHaveBeenCalledTimes(1);
    expect(speech.engineCalls).not.toContain("start");
  });
});

describe("the dictation control's press", () => {
  test("the anchor centers the mic at the screen's bottom", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);

    expect(screen.getByTestId("dictation-anchor").props.className).toContain("items-center");
  });

  test("the shared press beat dips the circle under its ink veil for 120ms", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);

    const control = screen.getByTestId("dictation-control");
    const dip = screen.getByTestId("dictation-dip");
    const wash = screen.getByTestId("dictation-wash");

    // At rest the dip is declared at 120ms over the transform, and the wash is
    // already there but clear.
    expect(dip).toHaveStyle({
      transform: [{ scale: 1 }],
      transitionProperty: "transform",
      transitionDuration: "120ms",
    });
    expect(wash).toHaveStyle({
      opacity: 0,
      transitionProperty: "opacity",
      transitionDuration: "120ms",
    });

    await fireEvent(control, "pressIn");

    expect(dip).toHaveStyle({ transform: [{ scale: 0.98 }] });
    expect(wash).toHaveStyle({ opacity: 1 });

    await fireEvent(control, "pressOut");

    expect(dip).toHaveStyle({ transform: [{ scale: 1 }] });
    expect(wash).toHaveStyle({ opacity: 0 });
  });

  test("each tap answers with exactly one light haptic and no other moment does", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);

    // Readiness settling and the first paint are not presses.
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(0);

    await userEvent.press(screen.getByTestId("dictation-control"));

    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);

    await waitFor(() => expect(screen.getByText("Listening")).toBeTruthy());

    // Text arriving is the engine's fact, not a press.
    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });

    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);

    // The keyboard moves the control but is not a press either.
    await moveKeyboard(true);
    await moveKeyboard(false);

    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);

    await userEvent.press(screen.getByTestId("dictation-control"));

    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);
  });
});

describe("the dictation waves", () => {
  test("the rings play while listening holds no text and stop at the first slice", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();

    expect(screen.getByTestId("dictation-waves")).toBeTruthy();

    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut" });

    expect(screen.queryByTestId("dictation-waves")).toBeNull();
  });

  test("the rings also play while the microphone is still opening", async () => {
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
    expect(screen.getByTestId("dictation-waves")).toBeTruthy();

    await act(async () => openMicrophone());
    await waitFor(() => expect(screen.getByText("Listening")).toBeTruthy());

    expect(screen.getByTestId("dictation-waves")).toBeTruthy();
  });

  test("reduced motion keeps the wash and the fills and drops the dip, the bounce, and the rings", async () => {
    setReducedMotion(true);
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();

    const control = screen.getByTestId("dictation-control");
    const dip = screen.getByTestId("dictation-dip");
    const wash = screen.getByTestId("dictation-wash");

    expect(screen.queryByTestId("dictation-waves")).toBeNull();
    expect(screen.getByTestId("dictation-bounce").props.style?.transform).toBeUndefined();

    // The dip's declaration is still there, but reduced motion resolves it to
    // rest with no time; the wash still turns up, on the spot.
    expect(dip).toHaveStyle({
      transform: [{ scale: 1 }],
      transitionProperty: "transform",
      transitionDuration: "0ms",
    });
    expect(wash).toHaveStyle({
      opacity: 0,
      transitionProperty: "opacity",
      transitionDuration: "0ms",
    });

    await fireEvent(control, "pressIn");

    expect(dip).toHaveStyle({ transform: [{ scale: 1 }] });
    expect(wash).toHaveStyle({ opacity: 1 });

    await fireEvent(control, "pressOut");

    // The Sage fill and the caption carry the live state as tones.
    expect(screen.getByTestId("dictation-bounce").props.className).toContain("bg-secondary");
    expect(screen.getByText("Tap to stop")).toBeTruthy();
  });

  test("a peeked sheet leaves the live state to the Sage fill alone", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();

    // The engine's cap settles the run and rests the sheet at its peek strip;
    // the next start appends with that strip still over the run.
    await hear(speech, { type: "limit-reached" });
    await hear(speech, {
      type: "transcript",
      transcript: {
        text: "Bias cut in silk",
        segments: [],
        language: "en",
        audioMs: 60_000,
        finalizeMs: 900,
      },
    });

    await userEvent.press(screen.getByTestId("dictation-control"));
    await waitFor(() => expect(screen.getByText("Listening")).toBeTruthy());

    expect(screen.getByTestId("dictation-bounce").props.className).toContain("bg-secondary");
    expect(screen.queryByTestId("dictation-waves")).toBeNull();
  });
});
