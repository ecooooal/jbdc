import {
  DEFAULT_DICTATION_SETTINGS,
  type CorpusFolder,
  type CorpusRecording,
} from "@/features/speech";
import { TRANSCRIPT, readyToSpeak } from "./dictation-fixtures";

describe("the A7 corpus", () => {
  const FOLDER: CorpusFolder = { uri: "file:///storage/corpus", name: "corpus" };
  const RECORDING: CorpusRecording = {
    folder: FOLDER,
    path: "file:///storage/corpus/corpus-001.wav",
    fileName: "corpus-001.wav",
  };

  /** A ready surface whose folder has been picked and whose run has a WAV. */
  function corpusListening() {
    const tester = readyToSpeak();

    tester.send({ type: "corpus-folder-picked", folder: FOLDER });
    tester.send({ type: "start-pressed" });
    tester.send({ type: "corpus-recording-created", recording: RECORDING });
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

    tester.send({ type: "start-pressed" });

    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "pick-corpus-folder" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, folder: FOLDER },
    ]);
  });

  test("a settled Dictation appends the manifest entry pairing its WAV with its text", () => {
    const tester = corpusListening();

    tester.send({ type: "transcript", transcript: TRANSCRIPT });

    expect(tester.getState()).toMatchObject({
      phase: "settled",
      corpusFolder: FOLDER,
      corpusRecording: null,
    });
    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, folder: FOLDER },
      { type: "corpus-record", recording: RECORDING, text: TRANSCRIPT.text },
    ]);
  });

  test("with no folder picked the run starts no WAV and settles without a manifest line", () => {
    const tester = readyToSpeak();

    tester.send({ type: "start-pressed" });
    tester.send({ type: "engine-started", now: 1_000 });
    tester.send({ type: "transcript", transcript: TRANSCRIPT });

    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, folder: null },
    ]);
    expect(tester.getState().corpusRecording).toBeNull();
  });

  test("a stop that heard nothing deletes its WAV instead of pairing an empty text", () => {
    const tester = corpusListening();

    tester.send({ type: "transcript", transcript: { ...TRANSCRIPT, text: "" } });

    expect(tester.getEffects()).toContainEqual({ type: "corpus-discard", recording: RECORDING });
    expect(tester.getEffects()).not.toContainEqual(
      expect.objectContaining({ type: "corpus-record" }),
    );
    expect(tester.getState().corpusRecording).toBeNull();
  });

  test("a silent press deletes its WAV", () => {
    const tester = corpusListening();

    tester.send({ type: "silence", now: 2_000 });

    expect(tester.getEffects()).toContainEqual({ type: "corpus-discard", recording: RECORDING });
    expect(tester.getState().corpusRecording).toBeNull();
  });

  test("the ✕ deletes the live WAV", () => {
    const tester = corpusListening();

    tester.send({ type: "cleared" });

    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, folder: FOLDER },
      { type: "cancel" },
      { type: "corpus-discard", recording: RECORDING },
    ]);
  });

  test("leaving Edit stops the microphone, releases the services, and deletes the live WAV", () => {
    const tester = corpusListening();

    tester.send({ type: "visit-closed" });

    expect(tester.getEffects()).toEqual([
      { type: "request-permission" },
      { type: "prepare" },
      { type: "start", settings: DEFAULT_DICTATION_SETTINGS, folder: FOLDER },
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

    tester.send({ type: "corpus-failed", message: "The corpus folder could not be written." });

    expect(tester.getState().corpusError).toBe("The corpus folder could not be written.");

    tester.send({ type: "corpus-pick-pressed" });

    expect(tester.getState().corpusError).toBeNull();
  });
});
