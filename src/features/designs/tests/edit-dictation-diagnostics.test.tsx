import { screen, userEvent, waitFor } from "@testing-library/react-native";
import type { BenchmarkRun } from "@/features/pipeline";
import type { DictationRun } from "@/features/speech";
import { createFakeSpeech } from "@/features/speech/testing";
import { newDesign, setupEditDesignFixtures } from "./edit-design-screen-fixtures";
import { hear, openDictation, readySpeech, startRecording } from "./edit-dictation-fixtures";

// The flag build is the only build with the diagnostics strip and the A7
// corpus controls; these suites render that build against the fake engine.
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
});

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
    await userEvent.press(screen.getByRole("button", { name: "Stop" }));

    await waitFor(() => expect(consoleLog).toHaveBeenCalledTimes(1));

    const [line] = consoleLog.mock.calls[0];

    expect(JSON.parse(line.slice("[dictation] ".length))).toMatchObject({
      sliceCount: 0,
      rawFinalCharacters: 0,
      rawFinalPreview: "",
    });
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
    expect(screen.queryByRole("button", { name: "Pick f16" })).toBeNull();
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

    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut in silk" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy());
    await userEvent.press(screen.getByRole("button", { name: "Stop" }));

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

    await hear(speech, { type: "slice-settled", sliceIndex: 0, text: "Bias cut in silk" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy());
    await userEvent.press(screen.getByRole("button", { name: "Stop" }));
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
    await userEvent.type(screen.getByLabelText("Expected text"), "Bias cut in raw silk");
    await startRecording();

    await userEvent.press(screen.getByRole("button", { name: "Stop" }));

    await waitFor(() =>
      expect(speech.corpusDiscards).toEqual(["file:///storage/corpus/corpus-001.wav"]),
    );
    expect(speech.corpusEntries).toEqual([]);
  });
});

describe("the LLM benchmark in the flag build", () => {
  const BENCHMARK: BenchmarkRun = {
    promptTokens: 100,
    promptMs: 500,
    prefillTokensPerSecond: 200,
    predictedTokens: 40,
    predictedMs: 2_000,
    decodeTokensPerSecond: 20,
    context: { n_ctx: 2048, n_parallel: 1, n_gpu_layers: 0, n_threads: 4, use_mmap: true },
    completion: { enable_thinking: false, temperature: 0, top_k: 1, seed: 42 },
    fieldKeys: ["silhouette", "neckline", "sleeveType"],
    peakRssBytes: 612_000_000,
  };

  test("running the benchmark shows its line and logs one structured line", async () => {
    const design = newDesign();
    const speech = readySpeech();
    const run = jest.fn(async () => BENCHMARK);

    await openDictation(speech, design.id, { run });
    await userEvent.press(screen.getByTestId("diagnostics-toggle"));
    await userEvent.press(screen.getByRole("button", { name: "Run benchmark" }));

    await waitFor(() =>
      expect(screen.getByTestId("diagnostics-benchmark")).toHaveTextContent(
        "prefill 200.0 tok/s · decode 20.0 tok/s · peak rss 612 MB",
      ),
    );
    expect(run).toHaveBeenCalledTimes(1);

    const [line] =
      consoleLog.mock.calls.find(([text]) => String(text).startsWith("[benchmark] ")) ?? [];

    expect(JSON.parse(String(line).slice("[benchmark] ".length))).toEqual(BENCHMARK);
  });

  test("the run button is disabled while a run is in flight", async () => {
    const design = newDesign();
    const speech = readySpeech();
    const run = jest.fn(() => new Promise<never>(() => {}));

    await openDictation(speech, design.id, { run });
    await userEvent.press(screen.getByTestId("diagnostics-toggle"));
    await userEvent.press(screen.getByRole("button", { name: "Run benchmark" }));

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Run benchmark" }).props.accessibilityState,
      ).toEqual({ disabled: true }),
    );
    expect(screen.getByText("Running…")).toBeTruthy();
  });

  test("without a composed benchmark the strip offers no run", async () => {
    const design = newDesign();
    const speech = readySpeech();

    await openDictation(speech, design.id);
    await userEvent.press(screen.getByTestId("diagnostics-toggle"));

    expect(screen.queryByRole("button", { name: "Run benchmark" })).toBeNull();
  });
});
