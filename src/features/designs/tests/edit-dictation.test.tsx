import { act, fireEvent, screen, userEvent, waitFor } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { Linking } from "react-native";
import { getDesign } from "@/features/designs";
import { listDesignEvents } from "@/features/history";
import { createFakeSpeech } from "@/features/speech/testing";
import { DICTATION_SCROLL_CLEARANCE } from "../components/dictation-control";
import { database, newDesign, setupEditDesignFixtures } from "./edit-design-screen-fixtures";
import {
  hear,
  mockKeyboard,
  mockKeyboardListeners,
  moveKeyboard,
  openDictation,
  readySpeech,
  resetKeyboard,
  startRecording,
} from "./edit-dictation-fixtures";

// The controller is native; the screen only asks whether the keys are up and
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
  resetKeyboard();
});

/**
 * The reanimated stand-in's reduce-motion switch: the setup mock reads this
 * global, so a suite sets it before mounting and restores it afterwards.
 */
function setReducedMotion(reduced: boolean): void {
  (globalThis as { __reducedMotion?: boolean }).__reducedMotion = reduced;
}

/** The fixtures mount the SafeAreaProvider with this bottom inset. */
const BOTTOM_INSET = 34;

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

    // The caption is a door, and the mic's hint names where it leads.
    expect(screen.getByTestId("dictation-control")).toHaveProp(
      "accessibilityHint",
      "Opens the Voice Feature screen",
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

    // The caption is a door, and the mic's hint names where it leads.
    expect(screen.getByTestId("dictation-control")).toHaveProp(
      "accessibilityHint",
      "Opens the microphone settings",
    );

    await userEvent.press(screen.getByRole("button", { name: "Microphone off" }));

    expect(openSettings).toHaveBeenCalledTimes(1);
    expect(speech.engineCalls).not.toContain("start");
  });

  test("the dock arrives with its entering animation once the form is there", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);

    expect(screen.getByTestId("dictation-dock").props.entering).toBeDefined();
    expect(screen.queryByTestId("edit-loading")).toBeNull();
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

    await startRecording();

    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);

    // The keyboard's own facts are not presses either.
    await moveKeyboard(true);
    await moveKeyboard(false);

    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });
});

describe("the mic's visibility", () => {
  test("the mic is gone the moment the tap opens a run and only Clear brings it back", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);

    expect(screen.getByTestId("dictation-control")).toBeTruthy();

    await startRecording();

    // The tap opens the sheet and removes the mic at once, before any final.
    expect(screen.queryByTestId("dictation-control")).toBeNull();

    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });
    await waitFor(() => expect(screen.getByTestId("dictation-sheet")).toBeTruthy());

    expect(screen.queryByTestId("dictation-control")).toBeNull();

    await userEvent.press(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(screen.queryByTestId("dictation-control")).toBeNull();

    await userEvent.press(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(screen.getByTestId("dictation-control")).toBeTruthy());
  });

  test("the tap leaves no ring and no second meter: the sheet's strip carries the only live indication", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();

    expect(screen.getByTestId("dictation-sheet")).toBeTruthy();
    expect(screen.getByTestId("dictation-progress", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId("dictation-control")).toBeNull();
  });
});

describe("the dictation dock's blur", () => {
  test("the bar takes touches and the resting dock has no caption", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);

    expect(screen.getByTestId("dictation-control")).toBeTruthy();
    expect(screen.getByTestId("dictation-backdrop")).toHaveProp("pointerEvents", "auto");
    expect(screen.queryByText("Edit with voice")).toBeNull();
  });

  test("the dock leaves as soon as the run opens, and the sheet carries the live state", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);

    expect(screen.getByTestId("dictation-backdrop")).toBeTruthy();

    await startRecording();

    expect(screen.queryByTestId("dictation-backdrop")).toBeNull();
    expect(screen.getByTestId("dictation-sheet")).toBeTruthy();
    expect(screen.getByText("Listening")).toBeTruthy();

    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });

    expect(screen.queryByTestId("dictation-backdrop")).toBeNull();
    expect(screen.queryByTestId("dictation-control")).toBeNull();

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
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(screen.queryByTestId("dictation-control")).toBeNull();
    expect(screen.queryByTestId("dictation-backdrop")).toBeNull();
  });

  test("reduced motion still opens the sheet, drops the mic bounce, and draws no ring", async () => {
    setReducedMotion(true);
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);

    expect(screen.getByTestId("dictation-bounce").props.style?.transform).toBeUndefined();

    await startRecording();

    expect(screen.getByTestId("dictation-sheet")).toBeTruthy();
    expect(screen.getByTestId("dictation-progress", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId("dictation-control")).toBeNull();
  });
});

describe("the form under the control", () => {
  test("the scroll's clearance clears the footer bar, not just the circle", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);

    expect(screen.getByTestId("edit-form").props.contentContainerStyle.paddingBottom).toBe(
      BOTTOM_INSET + DICTATION_SCROLL_CLEARANCE,
    );
  });
});

describe("the control and the keys", () => {
  test("the mount read hides the resting control when the keys are already up", async () => {
    const design = newDesign();
    const speech = readySpeech();

    // The effect's timing is not observable here: this covers the reading,
    // not the painted frame.
    mockKeyboard.visible = true;
    await openDictation(speech, design.id);

    expect(screen.queryByTestId("dictation-control")).toBeNull();
  });
});

describe("leaving Edit", () => {
  test("leaving Edit stops the microphone, releases the services, and writes nothing", async () => {
    const design = newDesign();
    const before = getDesign(database, design.id);
    const speech = readySpeech();
    const view = await openDictation(speech, design.id);

    await startRecording();
    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut" });

    await act(async () => {
      view.unmount();
    });

    expect(speech.engineCalls).toContain("cancel");
    expect(speech.engineCalls).toContain("release");
    expect(getDesign(database, design.id)).toEqual(before);
    expect(listDesignEvents(database, design.id)).toEqual([]);
  });
});
