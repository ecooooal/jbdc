import { createReducerTester } from "@/shared/testing/reducer-tester";
import { SPEECH_MODEL_FILES } from "../lib/model-manifest";
import {
  createInitialVoiceReadinessState,
  createVoiceReadinessReducer,
} from "../lib/voice-readiness-reducer";

const [WHISPER, VAD] = SPEECH_MODEL_FILES;

function readiness() {
  return createReducerTester(
    createVoiceReadinessReducer(SPEECH_MODEL_FILES),
    createInitialVoiceReadinessState(),
  );
}

/** A downloading state's files at zero, both incomplete. */
const ZERO_FILES = [
  { fileName: WHISPER.fileName, bytes: 0, totalBytes: WHISPER.bytes, complete: false },
  { fileName: VAD.fileName, bytes: 0, totalBytes: VAD.bytes, complete: false },
];

/** The same files with 12.4 MB into the first. */
const PROGRESS_FILES = [
  { fileName: WHISPER.fileName, bytes: 12_400_000, totalBytes: WHISPER.bytes, complete: false },
  { fileName: VAD.fileName, bytes: 0, totalBytes: VAD.bytes, complete: false },
];

/** Both files at their published sizes: the manifest's total. */
const COMPLETE_FILES = [
  { fileName: WHISPER.fileName, bytes: WHISPER.bytes, totalBytes: WHISPER.bytes, complete: true },
  { fileName: VAD.fileName, bytes: VAD.bytes, totalBytes: VAD.bytes, complete: true },
];

const MANIFEST_BYTES = WHISPER.bytes + VAD.bytes;

describe("voice readiness", () => {
  test("a download starts at the bytes already on disk", () => {
    const tester = readiness();

    tester.send({ type: "readiness-read", ready: false, resumableBytes: 0 });
    tester.send({ type: "download-pressed" });

    expect(tester.getState()).toEqual({ status: "downloading", bytes: 0, files: ZERO_FILES });
    expect(tester.getEffects()).toEqual([{ type: "download" }]);
  });

  test("progress splits the aggregate bytes into each file's own share", () => {
    const tester = readiness();

    tester.send({ type: "readiness-read", ready: false, resumableBytes: 0 });
    tester.send({ type: "download-pressed" });
    tester.send({ type: "download-progress", bytes: 12_400_000 });

    expect(tester.getState()).toEqual({
      status: "downloading",
      bytes: 12_400_000,
      files: PROGRESS_FILES,
    });
  });

  test("a file that reaches its published size reads complete before the next starts", () => {
    const tester = readiness();

    tester.send({ type: "readiness-read", ready: false, resumableBytes: 0 });
    tester.send({ type: "download-pressed" });
    tester.send({ type: "download-progress", bytes: WHISPER.bytes + 1_000 });

    expect(tester.getState()).toEqual({
      status: "downloading",
      bytes: WHISPER.bytes + 1_000,
      files: [
        {
          fileName: WHISPER.fileName,
          bytes: WHISPER.bytes,
          totalBytes: WHISPER.bytes,
          complete: true,
        },
        { fileName: VAD.fileName, bytes: 1_000, totalBytes: VAD.bytes, complete: false },
      ],
    });
  });

  test("a read arriving during a download leaves it downloading with its bytes", () => {
    const tester = readiness();

    tester.send({ type: "readiness-read", ready: false, resumableBytes: 0 });
    tester.send({ type: "download-pressed" });
    tester.send({ type: "download-progress", bytes: 12_400_000 });
    tester.send({ type: "readiness-read", ready: false, resumableBytes: 0 });

    expect(tester.getState()).toEqual({
      status: "downloading",
      bytes: 12_400_000,
      files: PROGRESS_FILES,
    });
  });

  test("a finished download verifies before it is ready offline", () => {
    const tester = readiness();

    tester.send({ type: "readiness-read", ready: false, resumableBytes: 0 });
    tester.send({ type: "download-pressed" });
    tester.send({ type: "download-finished" });

    expect(tester.getState()).toEqual({ status: "verifying" });
    expect(tester.getEffects()).toEqual([{ type: "download" }, { type: "verify" }]);

    tester.send({ type: "verify-finished" });

    expect(tester.getState()).toEqual({ status: "ready" });
  });

  test("a partial download that reaches the manifest total is still not ready", () => {
    const tester = readiness();

    tester.send({ type: "readiness-read", ready: false, resumableBytes: 12_400_000 });
    tester.send({ type: "download-pressed" });
    tester.send({ type: "download-progress", bytes: MANIFEST_BYTES });

    expect(tester.getState()).toEqual({
      status: "downloading",
      bytes: MANIFEST_BYTES,
      files: COMPLETE_FILES,
    });

    tester.send({ type: "download-finished" });

    expect(tester.getState()).toEqual({ status: "verifying" });

    tester.send({ type: "verify-finished" });

    expect(tester.getState()).toEqual({ status: "ready" });
  });

  test("a reading is ready only when it says ready, and carries its bytes otherwise", () => {
    const partial = readiness();

    partial.send({ type: "readiness-read", ready: false, resumableBytes: 12_400_000 });

    expect(partial.getState()).toEqual({
      status: "not-downloaded",
      resumableBytes: 12_400_000,
    });

    const verified = readiness();

    verified.send({ type: "readiness-read", ready: true, resumableBytes: 0 });

    expect(verified.getState()).toEqual({ status: "ready" });
  });

  test("a failed download keeps its bytes and a retry resumes them", () => {
    const tester = readiness();

    tester.send({ type: "readiness-read", ready: false, resumableBytes: 0 });
    tester.send({ type: "download-pressed" });
    tester.send({ type: "download-progress", bytes: 12_400_000 });
    tester.send({ type: "download-failed", message: "The download stopped." });

    expect(tester.getState()).toEqual({
      status: "failed",
      message: "The download stopped.",
      resumableBytes: 12_400_000,
    });

    tester.send({ type: "download-pressed" });

    expect(tester.getState()).toEqual({
      status: "downloading",
      bytes: 12_400_000,
      files: PROGRESS_FILES,
    });
    expect(tester.getEffects()).toEqual([{ type: "download" }, { type: "download" }]);
  });

  test("a relaunch resumes a download from the reading's bytes", () => {
    const tester = readiness();

    tester.send({ type: "readiness-read", ready: false, resumableBytes: 12_400_000 });

    expect(tester.getState()).toEqual({ status: "not-downloaded", resumableBytes: 12_400_000 });

    tester.send({ type: "download-pressed" });

    expect(tester.getState()).toEqual({
      status: "downloading",
      bytes: 12_400_000,
      files: PROGRESS_FILES,
    });
  });

  test("a checksum mismatch reports a failure with Retry and keeps the surviving bytes", () => {
    const tester = readiness();

    tester.send({ type: "readiness-read", ready: false, resumableBytes: 0 });
    tester.send({ type: "download-pressed" });
    tester.send({ type: "download-finished" });
    tester.send({
      type: "verify-failed",
      message: "The Voice Feature did not verify.",
      resumableBytes: WHISPER.bytes,
    });

    expect(tester.getState()).toEqual({
      status: "failed",
      message: "The Voice Feature did not verify.",
      resumableBytes: WHISPER.bytes,
    });
    expect(tester.getEffects()).toEqual([{ type: "download" }, { type: "verify" }]);
  });

  test("both verified files read as ready offline", () => {
    const tester = readiness();

    tester.send({ type: "readiness-read", ready: true, resumableBytes: 0 });

    expect(tester.getState()).toEqual({ status: "ready" });
    expect(tester.getEffects()).toEqual([]);
  });

  test("delete removes both files and returns to not downloaded", () => {
    const tester = readiness();

    tester.send({ type: "readiness-read", ready: true, resumableBytes: 0 });
    tester.send({ type: "delete-pressed" });

    expect(tester.getState()).toEqual({ status: "deleting" });
    expect(tester.getEffects()).toEqual([{ type: "delete" }]);

    tester.send({ type: "deleted" });

    expect(tester.getState()).toEqual({ status: "not-downloaded", resumableBytes: 0 });
  });
});
