import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { AppState, Dimensions, Linking } from "react-native";
import { getDesign } from "@/features/designs";
import { listDesignEvents } from "@/features/history";
import type { BenchmarkRow, DictationRun, Speech } from "@/features/speech";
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

let consoleLog: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  // Every run logs one structured line; suites read it from this spy.
  consoleLog = jest.spyOn(console, "log").mockImplementation();
});

afterEach(() => {
  jest.restoreAllMocks();
  mockKeyboard.visible = false;
  mockKeyboardListeners.clear();
});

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

const BENCH_ROWS: readonly BenchmarkRow[] = [
  { model: "q8_0", encodeMs: 1_200, decodeMs: 2_400, batchMs: 300, promptMs: 100 },
  { model: "f16", encodeMs: 1_100, decodeMs: 2_200, batchMs: 300, promptMs: 100 },
];

const RUN: DictationRun = {
  audioMs: 15_000,
  activationMs: 400,
  firstSpeechMs: 600,
  finalizeMs: 1_800,
  draftCount: 3,
  sliceCount: 2,
  sliceEndReasons: ["silence", "end_of_stream"],
  rawFinalCharacters: 16,
  rawFinalPreview: "Bias cut in silk",
  settings: { drafts: true, maxSliceSeconds: 15, audioSource: 6, minAvgLogprob: null },
};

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

describe("the diagnostics strip", () => {
  test("the collapsed strip is one mono line for the last run", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await hear(speech, { type: "run", run: RUN });

    const summary = screen.getByTestId("diagnostics-summary");

    expect(summary).toHaveTextContent("audio 15.0s · final 1.8s · 3 drafts · 2 slices");
    expect(summary.props.numberOfLines).toBe(1);
    expect(summary.props.className).toContain("font-mono");
  });

  test("each switch carries its setting into the next run", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await userEvent.press(screen.getByTestId("diagnostics-toggle"));

    await userEvent.press(screen.getByRole("switch", { name: "Drafts" }));
    await userEvent.press(screen.getByRole("switch", { name: "Max slice" }));
    await userEvent.press(screen.getByRole("switch", { name: "Audio source" }));
    await userEvent.press(screen.getByRole("switch", { name: "Min avg logprob" }));

    await startRecording();

    expect(speech.startSettings).toHaveLength(1);
  });

  test("every run emits one structured log line for logcat", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await hear(speech, { type: "run", run: RUN });
    await hear(speech, { type: "run", run: { ...RUN, audioMs: 30_000 } });

    expect(consoleLog).toHaveBeenCalledTimes(2);

    const [line] = consoleLog.mock.calls[0];

    expect(line.startsWith("[dictation] ")).toBe(true);
    expect(JSON.parse(line.slice("[dictation] ".length))).toMatchObject({
      audioMs: 15_000,
      draftCount: 3,
    });
  });

  test("a stop with no text still emits one run line", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await startRecording();
    await userEvent.press(screen.getByTestId("dictation-control"));

    await waitFor(() => expect(consoleLog).toHaveBeenCalledTimes(1));

    const [line] = consoleLog.mock.calls[0];

    expect(JSON.parse(line.slice("[dictation] ".length))).toMatchObject({
      sliceCount: 0,
      rawFinalCharacters: 0,
      rawFinalPreview: "",
    });
  });

  test("Pick f16 benches the sideloaded model beside q8_0", async () => {
    const design = newDesign();
    const speech = createFakeSpeech({
      readiness: { status: "ready" },
      benchmarkRows: BENCH_ROWS,
    });

    await openDictation(speech, design.id);
    await userEvent.press(screen.getByTestId("diagnostics-toggle"));
    await userEvent.press(screen.getByRole("button", { name: "Pick f16" }));

    await waitFor(() =>
      expect(
        screen.getByText("q8_0 encode 1.2s · decode 2.4s · batch 0.3s · prompt 0.1s"),
      ).toBeTruthy(),
    );
    expect(
      screen.getByText("f16 encode 1.1s · decode 2.2s · batch 0.3s · prompt 0.1s"),
    ).toBeTruthy();
    expect(speech.engineCalls).toContain("benchmark-f16");
  });

  test("the expanded strip shows the last run's timings, counts, ends, raw final, and settings", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await hear(speech, { type: "run", run: RUN });

    await userEvent.press(screen.getByTestId("diagnostics-toggle"));

    expect(
      screen.getByText("audio 15.0s · activation 0.4s · first speech 0.6s · final 1.8s"),
    ).toBeTruthy();
    expect(screen.getByText("3 drafts · 2 slices")).toBeTruthy();
    expect(screen.getByText("slice 0 silence · slice 1 end_of_stream")).toBeTruthy();
    expect(screen.getByText("raw final 16 chars: Bias cut in silk")).toBeTruthy();
    expect(
      screen.getByText("settings: drafts on · slice 15s · source 6 · logprob unset"),
    ).toBeTruthy();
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

describe("the A7 corpus in the flag build", () => {
  const FOLDER = { uri: "file:///storage/corpus", name: "corpus" };

  /** Picks the fake's corpus folder from the expanded diagnostics strip. */
  async function pickCorpusFolder() {
    await userEvent.press(screen.getByTestId("diagnostics-toggle"));
    await userEvent.press(screen.getByRole("button", { name: "Pick corpus folder" }));

    await waitFor(() =>
      expect(screen.getByTestId("diagnostics-corpus")).toHaveTextContent("corpus: corpus"),
    );
  }

  test("a picked folder writes the settled run's WAV and pairs it with the typed expected text", async () => {
    const design = newDesign();
    const speech = createFakeSpeech({
      readiness: { status: "ready" },
      corpusFolder: FOLDER,
    });

    await openDictation(speech, design.id);

    await userEvent.press(screen.getByTestId("diagnostics-toggle"));
    expect(screen.queryByLabelText("Expected text")).toBeNull();

    await userEvent.press(screen.getByRole("button", { name: "Pick corpus folder" }));

    await waitFor(() =>
      expect(screen.getByTestId("diagnostics-corpus")).toHaveTextContent("corpus: corpus"),
    );
    await userEvent.type(screen.getByLabelText("Expected text"), "Bias cut in raw silk");
    await startRecording();

    expect(speech.corpusCalls).toEqual(["pick", "create"]);
    expect(speech.startAudioPaths).toEqual(["file:///storage/corpus/corpus-001.wav"]);

    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut in silk" });
    await userEvent.press(screen.getByTestId("dictation-control"));

    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());
    expect(speech.corpusEntries).toEqual([
      { audio: "corpus-001.wav", text: "Bias cut in raw silk" },
    ]);
  });

  test("with no folder picked the run asks for no WAV and lands no manifest entry", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await userEvent.press(screen.getByTestId("diagnostics-toggle"));

    expect(screen.getByTestId("diagnostics-corpus")).toHaveTextContent("corpus off");

    await startRecording();

    expect(speech.startAudioPaths).toEqual([undefined]);

    await hear(speech, { type: "provisional", sliceIndex: 0, text: "Bias cut in silk" });
    await userEvent.press(screen.getByTestId("dictation-control"));
    await waitFor(() => expect(screen.getByText("Heard")).toBeTruthy());

    expect(speech.corpusCalls).toEqual([]);
    expect(speech.corpusEntries).toEqual([]);
  });

  test("a silent press deletes the WAV its run wrote", async () => {
    const design = newDesign();
    const speech = createFakeSpeech({
      readiness: { status: "ready" },
      corpusFolder: FOLDER,
    });

    await openDictation(speech, design.id);
    await pickCorpusFolder();
    await startRecording();

    await hear(speech, { type: "silence" });

    expect(speech.corpusDiscards).toEqual(["file:///storage/corpus/corpus-001.wav"]);
    expect(speech.corpusEntries).toEqual([]);
  });
});
