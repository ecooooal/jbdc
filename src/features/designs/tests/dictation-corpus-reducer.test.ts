import {
  DEFAULT_DICTATION_SETTINGS,
  type CorpusFolder,
  type CorpusRecording,
} from "@/features/speech";
import { EMPTY_TRANSCRIPT, TRANSCRIPT, readyToSpeak } from "./dictation-fixtures";

describe("the A7 corpus", () => {
  const FOLDER: CorpusFolder = { uri: "file:///storage/corpus", name: "corpus" };
  const RECORDING: CorpusRecording = {
    folder: FOLDER,
    path: "file:///storage/corpus/corpus-001.wav",
    fileName: "corpus-001.wav",
  };
  const SECOND_RECORDING: CorpusRecording = {
    folder: FOLDER,
    path: "file:///storage/corpus/corpus-002.wav",
    fileName: "corpus-002.wav",
  };

  const EXPECTED_TEXT = "Bias cut in raw silk";

  /** A ready surface with the folder picked and the next run's expected text typed. */
  function corpusReady() {
    const tester = readyToSpeak();

    tester.send({ type: "corpus-folder-picked", folder: FOLDER });
    tester.send({ type: "expected-text-changed", text: EXPECTED_TEXT });

    return tester;
  }

  /** A corpus-ready surface whose run has a WAV and a live microphone. */
  function corpusListening() {
    const tester = corpusReady();

    tester.send({ type: "start-pressed" });
    tester.send({ type: "corpus-recording-created", recording: RECORDING, runId: 1 });
    tester.send({ type: "engine-started", now: 1_000 });

    return tester;
  }

  test("picking a folder turns the next run's WAV mode on", () => {
    const tester = readyToSpeak();

    tester.send({ type: "corpus-pick-pressed" });

    expect(tester.getState()).toMatchObject({
      corpusPicking: true,
      corpusFolder: null,
    });
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "pick-corpus-folder" },
    ]);

    tester.send({ type: "corpus-folder-picked", folder: FOLDER });

    expect(tester.getState()).toMatchObject({
      corpusPicking: false,
      corpusFolder: FOLDER,
    });

    tester.send({ type: "expected-text-changed", text: EXPECTED_TEXT });
    tester.send({ type: "start-pressed" });

    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "pick-corpus-folder" },
      { type: "warm-extractor" },
      { type: "create-corpus-recording", folder: FOLDER, runId: 1 },
    ]);

    tester.send({ type: "corpus-recording-created", recording: RECORDING, runId: 1 });

    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "pick-corpus-folder" },
      { type: "warm-extractor" },
      { type: "create-corpus-recording", folder: FOLDER, runId: 1 },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: RECORDING.path },
    ]);
  });

  test("a start with a picked folder and no expected text records nothing and asks for the text", () => {
    const tester = readyToSpeak();

    tester.send({ type: "corpus-folder-picked", folder: FOLDER });
    tester.send({ type: "start-pressed" });

    expect(tester.getState()).toMatchObject({
      phase: "idle",
      corpusFolder: FOLDER,
      corpusError: "Type the expected text before recording.",
    });
    expect(tester.getEffects()).toEqual([{ type: "request-permission" }, { type: "prepare" }]);
  });

  test("typing the expected text clears the request and lets the next start record", () => {
    const tester = readyToSpeak();

    tester.send({ type: "corpus-folder-picked", folder: FOLDER });
    tester.send({ type: "start-pressed" });
    tester.send({ type: "expected-text-changed", text: EXPECTED_TEXT });

    expect(tester.getState()).toMatchObject({
      corpusExpectedText: EXPECTED_TEXT,
      corpusError: null,
    });

    tester.send({ type: "start-pressed" });

    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "warm-extractor" },
      { type: "create-corpus-recording", folder: FOLDER, runId: 1 },
    ]);
  });

  test("a settled Dictation appends the manifest entry pairing its WAV with the typed expected text", () => {
    const tester = corpusListening();

    tester.send({ type: "expected-text-changed", text: "Bias cut in raw silk" });
    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });

    expect(tester.getState()).toMatchObject({
      phase: "settled",
      corpusFolder: FOLDER,
      corpusRecording: null,
      corpusExpectedText: "Bias cut in raw silk",
    });
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "warm-extractor" },
      { type: "create-corpus-recording", folder: FOLDER, runId: 1 },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: RECORDING.path },
      {
        type: "corpus-record",
        recording: RECORDING,
        text: "Bias cut in raw silk",
        transcript: TRANSCRIPT,
        runId: 1,
      },
    ]);
  });

  test("with no folder picked the run starts no WAV and settles without a manifest line", () => {
    const tester = readyToSpeak();

    tester.send({ type: "start-pressed" });
    tester.send({ type: "engine-started", now: 1_000 });
    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });

    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "warm-extractor" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);
    expect(tester.getState().corpusRecording).toBeNull();
  });

  test("a WAV that cannot be created starts the engine without one", () => {
    const tester = corpusReady();

    tester.send({ type: "start-pressed" });
    tester.send({
      type: "corpus-failed",
      message: "The corpus folder could not be written.",
      runId: 1,
    });

    expect(tester.getState()).toMatchObject({
      phase: "activating",
      corpusError: "The corpus folder could not be written.",
    });
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "warm-extractor" },
      { type: "create-corpus-recording", folder: FOLDER, runId: 1 },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: null },
    ]);
  });

  test("a manifest failure after the run settled only shows its message", () => {
    const tester = corpusListening();

    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    const before = tester.getEffects().length;
    tester.send({
      type: "corpus-failed",
      message: "The corpus folder could not be written.",
      runId: 1,
    });

    expect(tester.getState()).toMatchObject({
      phase: "settled",
      corpusError: "The corpus folder could not be written.",
    });
    expect(tester.getEffects().slice(before)).toEqual([]);
  });

  test("a stop that heard nothing deletes its WAV instead of pairing an empty text", () => {
    const tester = corpusListening();

    tester.send({
      type: "transcript",
      transcript: { ...TRANSCRIPT, text: "" },
      now: 10_000,
    });

    expect(tester.getEffects()).toContainEqual({ type: "corpus-discard", recording: RECORDING });
    expect(tester.getEffects()).not.toContainEqual(
      expect.objectContaining({ type: "corpus-record" }),
    );
    expect(tester.getState().corpusRecording).toBeNull();
  });

  test("a WAV allocated for the run the background ended is deleted rather than adopted", () => {
    const tester = corpusReady();

    tester.send({ type: "start-pressed" });
    tester.send({ type: "backgrounded" });
    const before = tester.getEffects().length;
    tester.send({ type: "corpus-recording-created", recording: RECORDING, runId: 1 });

    expect(tester.getState().corpusRecording).toBeNull();
    expect(tester.getEffects().slice(before)).toEqual([
      { type: "corpus-discard", recording: RECORDING },
    ]);
  });

  test("a WAV allocated for the run the background ended is discarded and the new run starts once", () => {
    const tester = corpusReady();

    tester.send({ type: "start-pressed" });
    tester.send({ type: "backgrounded" });
    tester.send({ type: "start-pressed" });
    const beforeStale = tester.getEffects().length;
    tester.send({ type: "corpus-recording-created", recording: RECORDING, runId: 1 });

    expect(tester.getState().corpusRecording).toBeNull();
    expect(tester.getEffects().slice(beforeStale)).toEqual([
      { type: "corpus-discard", recording: RECORDING },
    ]);

    const beforeCurrent = tester.getEffects().length;
    tester.send({
      type: "corpus-recording-created",
      recording: SECOND_RECORDING,
      runId: 3,
    });

    expect(tester.getState().corpusRecording).toEqual(SECOND_RECORDING);
    expect(tester.getEffects().slice(beforeCurrent)).toEqual([
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: SECOND_RECORDING.path },
    ]);
  });

  test("a corpus failure for the run the background ended does not start the new run", () => {
    const tester = corpusReady();

    tester.send({ type: "start-pressed" });
    tester.send({ type: "backgrounded" });
    tester.send({ type: "start-pressed" });
    const before = tester.getEffects().length;
    tester.send({
      type: "corpus-failed",
      message: "The corpus folder could not be written.",
      runId: 1,
    });

    expect(tester.getState()).toMatchObject({
      phase: "activating",
      corpusError: "The corpus folder could not be written.",
    });
    expect(tester.getEffects().slice(before)).toEqual([]);
  });

  test("a WAV allocated after Edit closes is deleted rather than adopted", () => {
    const tester = corpusReady();

    tester.send({ type: "start-pressed" });
    tester.send({ type: "visit-closed" });
    tester.send({ type: "corpus-recording-created", recording: RECORDING, runId: 1 });

    expect(tester.getState().corpusRecording).toBeNull();
    expect(tester.getState().corpusFolder).toBeNull();
    expect(tester.getEffects()).toContainEqual({ type: "corpus-discard", recording: RECORDING });
  });

  test("a Stop that heard no text deletes its WAV", () => {
    const tester = corpusListening();

    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: EMPTY_TRANSCRIPT, now: 2_000 });

    expect(tester.getEffects()).toContainEqual({ type: "corpus-discard", recording: RECORDING });
    expect(tester.getState()).toMatchObject({ phase: "idle", corpusRecording: null });
  });

  test("a silent Continue run deletes its WAV and keeps the kept text", () => {
    const tester = corpusListening();

    tester.send({ type: "transcript", transcript: TRANSCRIPT, now: 10_000 });
    tester.send({ type: "start-pressed" });
    tester.send({ type: "corpus-recording-created", recording: SECOND_RECORDING, runId: 2 });
    tester.send({ type: "engine-started", now: 2_000 });
    const before = tester.getEffects().length;

    tester.send({ type: "stop-pressed" });
    tester.send({ type: "transcript", transcript: EMPTY_TRANSCRIPT, now: 10_000 });

    expect(tester.getState()).toMatchObject({
      phase: "settled",
      keptText: TRANSCRIPT.text,
      sheet: "full",
      notice: "nothing-heard",
      corpusRecording: null,
    });
    expect(tester.getEffects().slice(before)).toEqual([
      { type: "stop" },
      { type: "corpus-discard", recording: SECOND_RECORDING },
    ]);
  });

  test("leaving Edit stops the microphone, releases the services, and deletes the live WAV", () => {
    const tester = corpusListening();

    tester.send({ type: "visit-closed" });

    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "warm-extractor" },
      { type: "create-corpus-recording", folder: FOLDER, runId: 1 },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, path: RECORDING.path },
      { type: "cancel" },
      { type: "release" },
      { type: "corpus-discard", recording: RECORDING },
    ]);
    expect(tester.getState().corpusFolder).toBeNull();
  });

  test("the picker cannot open while the microphone is live", () => {
    const tester = corpusListening();

    tester.send({ type: "corpus-pick-pressed" });

    expect(tester.getState().corpusPicking).toBe(false);
    expect(tester.getEffects()).not.toContainEqual({ type: "pick-corpus-folder" });
  });

  test("a cancelled pick keeps the folder already set", () => {
    const tester = readyToSpeak();

    tester.send({ type: "corpus-folder-picked", folder: FOLDER });
    tester.send({ type: "corpus-pick-pressed" });
    tester.send({ type: "corpus-folder-picked", folder: null });

    expect(tester.getState()).toMatchObject({
      corpusPicking: false,
      corpusFolder: FOLDER,
    });
  });

  test("a corpus failure is shown in the strip until the next pick", () => {
    const tester = readyToSpeak();

    tester.send({
      type: "corpus-failed",
      message: "The corpus folder could not be written.",
      runId: 0,
    });

    expect(tester.getState().corpusError).toBe("The corpus folder could not be written.");

    tester.send({ type: "corpus-pick-pressed" });

    expect(tester.getState().corpusError).toBeNull();
  });
});
