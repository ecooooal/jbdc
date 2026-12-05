import { createReducerTester } from "@/shared/testing/reducer-tester";
import {
  createInitialVoiceReadinessState,
  voiceReadinessReducer,
} from "../lib/voice-readiness-reducer";

function readiness() {
  return createReducerTester(voiceReadinessReducer, createInitialVoiceReadinessState());
}

describe("voice readiness", () => {
  test("a download starts at the bytes already on disk", () => {
    const tester = readiness();

    tester.send({ type: "readiness-read", ready: false, resumableBytes: 0 });
    tester.send({ type: "download-pressed" });

    expect(tester.getState()).toEqual({ status: "downloading", bytes: 0 });
    expect(tester.getEffects()).toEqual([{ type: "download" }]);
  });

  test("progress reports the aggregate bytes while downloading", () => {
    const tester = readiness();

    tester.send({ type: "readiness-read", ready: false, resumableBytes: 0 });
    tester.send({ type: "download-pressed" });
    tester.send({ type: "download-progress", bytes: 12_400_000 });

    expect(tester.getState()).toEqual({ status: "downloading", bytes: 12_400_000 });
  });

  test("a read arriving during a download leaves it downloading with its bytes", () => {
    const tester = readiness();

    tester.send({ type: "readiness-read", ready: false, resumableBytes: 0 });
    tester.send({ type: "download-pressed" });
    tester.send({ type: "download-progress", bytes: 12_400_000 });
    tester.send({ type: "readiness-read", ready: false, resumableBytes: 0 });

    expect(tester.getState()).toEqual({ status: "downloading", bytes: 12_400_000 });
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

    expect(tester.getState()).toEqual({ status: "downloading", bytes: 12_400_000 });
    expect(tester.getEffects()).toEqual([{ type: "download" }, { type: "download" }]);
  });

  test("a relaunch resumes a download from the reading's bytes", () => {
    const tester = readiness();

    tester.send({ type: "readiness-read", ready: false, resumableBytes: 12_400_000 });

    expect(tester.getState()).toEqual({ status: "not-downloaded", resumableBytes: 12_400_000 });

    tester.send({ type: "download-pressed" });

    expect(tester.getState()).toEqual({ status: "downloading", bytes: 12_400_000 });
  });

  test("a checksum mismatch reports a failure with Retry and no files kept", () => {
    const tester = readiness();

    tester.send({ type: "readiness-read", ready: false, resumableBytes: 0 });
    tester.send({ type: "download-pressed" });
    tester.send({ type: "download-finished" });
    tester.send({ type: "verify-failed", message: "The Voice Feature did not verify." });

    expect(tester.getState()).toEqual({
      status: "failed",
      message: "The Voice Feature did not verify.",
      resumableBytes: 0,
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
