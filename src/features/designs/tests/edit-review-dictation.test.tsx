import { act, screen, userEvent, waitFor, within } from "@testing-library/react-native";
import { getDesign } from "@/features/designs";
import type { ExtractionRun, LlmExtractor } from "@/features/pipeline";
import { listDesignEvents } from "@/features/history";
import { SttError, type Transcript } from "@/features/speech";
import { createStoredCategory, createStoredCollection } from "@/features/taxonomy/testing";
import { database, newDesign, setupEditDesignFixtures } from "./edit-design-screen-fixtures";
import {
  hear,
  mockKeyboard,
  mockKeyboardListeners,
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

// The review surface exists only in the flag build; these suites render that
// build against the fake speech object and a fake extractor.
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

/**
 * Wiring only (FRONTEND_STATE): the pipeline's and the sheets' rules are
 * proven on their reducers. These tests drive the mounted Edit screen from
 * the mic tap to the review sheet and assert what reaches the sheet, the
 * Design, and History.
 */
/** One run record with the diagnostics defaulted; a test names only what it reads. */
function extractionRun(parts: Partial<ExtractionRun> = {}): ExtractionRun {
  return {
    promptMs: 500,
    decodeTokensPerSecond: 20,
    rawAnswer: "",
    candidates: {},
    rejected: [],
    error: null,
    ...parts,
  };
}

function fakeExtractor(answer: ExtractionRun | Promise<ExtractionRun>): LlmExtractor {
  return { warm: async () => {}, extract: async () => answer };
}

function transcript(text: string): Transcript {
  return { text, segments: [], language: "en", audioMs: 1_000, finalizeMs: 100 };
}

function reviewSheet() {
  return within(screen.getByTestId("review-sheet"));
}

/** Records one run to its settled Transcript, the way Stop and the engine land it. */
async function dictate(speech: ReturnType<typeof readySpeech>, text: string) {
  await startRecording();
  await hear(speech, { type: "slice-settled", sliceIndex: 0, text });
  await userEvent.press(screen.getByRole("button", { name: "Stop" }));
  await hear(speech, { type: "transcript", transcript: transcript(text) });
}

async function openWithExtractor(extractor: LlmExtractor, designId: string) {
  const speech = readySpeech();

  await openDictation(speech, designId, undefined, extractor);

  return speech;
}

describe("opening the dictation sheet warms the extraction model", () => {
  test("the mic's tap warms the composed extractor once per open", async () => {
    const design = newDesign();
    const warm = jest.fn(async () => {});

    await openWithExtractor({ warm, extract: async () => extractionRun() }, design.id);

    expect(warm).not.toHaveBeenCalled();

    await startRecording();

    expect(warm).toHaveBeenCalledTimes(1);

    // A detent move is the same open: nothing asks the model's load a second
    // time.
    await userEvent.press(screen.getByRole("button", { name: "Peek dictation" }));
    expect(warm).toHaveBeenCalledTimes(1);

    await userEvent.press(screen.getByTestId("dictation-strip"));

    // A run that hears nothing closes the sheet and returns the mic; the next
    // tap opens it again and warms again.
    await userEvent.press(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(screen.getByTestId("dictation-control")).toBeTruthy());

    await startRecording();

    expect(warm).toHaveBeenCalledTimes(2);
  });
});

describe("the stop hands the settled Transcript to the pipeline", () => {
  test("the review sheet opens with the rule rows and the model's rows, and Apply writes them in one action", async () => {
    const design = newDesign();
    const category = createStoredCategory(database, { name: "Coat" });

    const speech = await openWithExtractor(
      fakeExtractor(extractionRun({ candidates: { silhouette: "Wide lapel" } })),
      design.id,
    );

    await dictate(speech, "A coat with a wide lapel");

    await waitFor(() => expect(screen.getByTestId("review-sheet")).toBeTruthy());
    expect(reviewSheet().getByText("A coat with a wide lapel")).toBeTruthy();
    expect(
      reviewSheet().getByRole("checkbox", { name: /Category/ }).props.accessibilityLabel,
    ).toContain("Coat");
    expect(
      reviewSheet().getByRole("checkbox", { name: /Silhouette/ }).props.accessibilityLabel,
    ).toContain("Wide lapel");

    await userEvent.press(reviewSheet().getByRole("button", { name: "Apply" }));

    await waitFor(() => expect(screen.queryByTestId("review-sheet")).toBeNull());
    expect(getDesign(database, design.id)).toMatchObject({
      categoryId: category.id,
      silhouette: "Wide lapel",
    });
  });

  test("a year-bearing Collection is matched by its spoken name and its row reads the taxonomy label", async () => {
    const design = newDesign();
    const collection = createStoredCollection(database, { name: "Spring", year: 2027 });

    const speech = await openWithExtractor(fakeExtractor(extractionRun()), design.id);

    await dictate(speech, "A coat from spring");

    await waitFor(() => expect(screen.getByTestId("review-sheet")).toBeTruthy());
    expect(
      reviewSheet().getByRole("checkbox", { name: /Collection/ }).props.accessibilityLabel,
    ).toContain("Spring (2027)");

    await userEvent.press(reviewSheet().getByRole("button", { name: "Apply" }));

    await waitFor(() => expect(screen.queryByTestId("review-sheet")).toBeNull());
    expect(getDesign(database, design.id)).toMatchObject({ collectionId: collection.id });
  });
});

describe("the degradation paths", () => {
  test("a model load failure opens the sheet with the rule rows and the fields to enter by hand", async () => {
    const design = newDesign();
    createStoredCategory(database, { name: "Coat" });

    const speech = await openWithExtractor(
      fakeExtractor(
        extractionRun({
          error: { stage: "init", message: "The extraction model could not load." },
        }),
      ),
      design.id,
    );

    await dictate(speech, "A coat with a wide lapel");

    await waitFor(() => expect(screen.getByTestId("review-sheet")).toBeTruthy());
    expect(
      reviewSheet().getByRole("checkbox", { name: /Category/ }).props.accessibilityLabel,
    ).toContain("Coat");
    expect(
      reviewSheet().getByText(/Enter by hand: Silhouette, Neckline, Sleeve type/),
    ).toBeTruthy();

    await userEvent.press(reviewSheet().getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(screen.queryByTestId("review-sheet")).toBeNull());
    expect(getDesign(database, design.id)?.silhouette).toBeNull();
  });

  test("an over-budget extraction opens the same degradation sheet", async () => {
    const design = newDesign();
    createStoredCategory(database, { name: "Coat" });

    const speech = await openWithExtractor(
      fakeExtractor(
        extractionRun({ error: { stage: "timeout", message: "The extraction ran out of time." } }),
      ),
      design.id,
    );

    await dictate(speech, "A coat with a wide lapel");

    await waitFor(() => expect(screen.getByTestId("review-sheet")).toBeTruthy());
    expect(
      reviewSheet().getByRole("checkbox", { name: /Category/ }).props.accessibilityLabel,
    ).toContain("Coat");
    expect(
      reviewSheet().getByText(/Enter by hand: Silhouette, Neckline, Sleeve type/),
    ).toBeTruthy();

    await userEvent.press(reviewSheet().getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(screen.queryByTestId("review-sheet")).toBeNull());
    expect(getDesign(database, design.id)?.silhouette).toBeNull();
  });

  test("a sheet with nothing to add says so plainly and offers no Apply", async () => {
    const design = newDesign();

    const speech = await openWithExtractor(fakeExtractor(extractionRun()), design.id);

    await dictate(speech, "Quietly made");

    await waitFor(() => expect(screen.getByTestId("review-sheet")).toBeTruthy());
    expect(reviewSheet().getByText("Nothing to add.")).toBeTruthy();
    expect(reviewSheet().queryByRole("button", { name: "Apply" })).toBeNull();
  });

  test("a speech failure shows one sentence and one recovery action", async () => {
    const design = newDesign();

    const speech = await openWithExtractor(fakeExtractor(extractionRun()), design.id);
    await startRecording();
    await hear(speech, {
      type: "error",
      error: new SttError("engine", "The microphone stopped."),
    });

    await waitFor(() => expect(screen.getByTestId("review-sheet")).toBeTruthy());
    expect(reviewSheet().getByText("The microphone stopped.")).toBeTruthy();
    expect(reviewSheet().queryByRole("button", { name: "Apply" })).toBeNull();

    await userEvent.press(reviewSheet().getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(screen.queryByTestId("review-sheet")).toBeNull());
  });
});

describe("dismissing discards the run", () => {
  test("a dismissal while sorting discards, and the late model answer arrives nowhere", async () => {
    const design = newDesign();
    createStoredCategory(database, { name: "Coat" });

    let answer!: (run: ExtractionRun) => void;
    const held = new Promise<ExtractionRun>((resolve) => {
      answer = resolve;
    });

    const speech = await openWithExtractor(fakeExtractor(held), design.id);

    await dictate(speech, "A coat with a wide lapel");

    // The rule-owned row has landed; the model is still reading.
    await waitFor(() => expect(screen.getByTestId("review-sheet")).toBeTruthy());
    expect(reviewSheet().getByText("Sorting into fields")).toBeTruthy();
    expect(
      reviewSheet().getByRole("checkbox", { name: /Category/ }).props.accessibilityLabel,
    ).toContain("Coat");

    await userEvent.press(reviewSheet().getByRole("button", { name: "Close review sheet" }));
    await waitFor(() => expect(screen.queryByTestId("review-sheet")).toBeNull());

    await act(async () => {
      answer(extractionRun({ candidates: { silhouette: "Wide lapel" } }));
    });

    // Nothing late lands: no sheet reopens, no field is written, and the
    // discarded run's kept text is gone — the mic is back.
    expect(screen.queryByTestId("review-sheet")).toBeNull();
    expect(getDesign(database, design.id)).toMatchObject({ categoryId: null, silhouette: null });
    expect(listDesignEvents(database, design.id)).toEqual([]);
    expect(screen.getByTestId("dictation-control")).toBeTruthy();
  });
});
