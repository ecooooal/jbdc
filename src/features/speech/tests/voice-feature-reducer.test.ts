import { createReducerTester } from "@/shared/testing/reducer-tester";
import { SPEECH_MODEL_FILES } from "../lib/model-manifest";
import {
  createInitialVoiceFeatureState,
  createVoiceFeatureReducer,
} from "../lib/voice-feature-reducer";

function feature() {
  return createReducerTester(
    createVoiceFeatureReducer(SPEECH_MODEL_FILES),
    createInitialVoiceFeatureState(),
  );
}

describe("the Voice Feature screen", () => {
  test("a ready feature asks before it deletes", () => {
    const tester = feature();

    tester.send({ type: "readiness-read", ready: true, resumableBytes: 0 });
    tester.send({ type: "delete-requested" });

    expect(tester.getState()).toEqual({
      readiness: { status: "ready" },
      confirmingDelete: true,
    });
    expect(tester.getEffects()).toEqual([]);

    tester.send({ type: "delete-dismissed" });

    expect(tester.getState()).toEqual({
      readiness: { status: "ready" },
      confirmingDelete: false,
    });
    expect(tester.getEffects()).toEqual([]);
  });

  test("a confirmed delete declares one delete and returns to not downloaded", () => {
    const tester = feature();

    tester.send({ type: "readiness-read", ready: true, resumableBytes: 0 });
    tester.send({ type: "delete-requested" });
    tester.send({ type: "delete-pressed" });

    expect(tester.getState()).toEqual({
      readiness: { status: "deleting" },
      confirmingDelete: false,
    });
    expect(tester.getEffects()).toEqual([{ type: "delete" }]);

    tester.send({ type: "deleted" });

    expect(tester.getState()).toEqual({
      readiness: { status: "not-downloaded", resumableBytes: 0 },
      confirmingDelete: false,
    });
  });

  test("a failed read keeps the readiness it has and declares nothing", () => {
    const tester = feature();

    tester.send({ type: "readiness-read", ready: true, resumableBytes: 0 });
    tester.send({ type: "read-failed" });

    expect(tester.getState()).toEqual({
      readiness: { status: "ready" },
      confirmingDelete: false,
    });
    expect(tester.getEffects()).toEqual([]);
  });

  test("a delete press with no question open declares nothing", () => {
    const tester = feature();

    tester.send({ type: "readiness-read", ready: true, resumableBytes: 0 });
    tester.send({ type: "delete-pressed" });

    expect(tester.getState()).toEqual({
      readiness: { status: "ready" },
      confirmingDelete: false,
    });
    expect(tester.getEffects()).toEqual([]);
  });

  test("only the ready state opens the delete question", () => {
    const tester = feature();

    tester.send({ type: "readiness-read", ready: false, resumableBytes: 12_400_000 });
    tester.send({ type: "delete-requested" });

    expect(tester.getState()).toEqual({
      readiness: { status: "not-downloaded", resumableBytes: 12_400_000 },
      confirmingDelete: false,
    });
  });
});
