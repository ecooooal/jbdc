import type { ExtractionRun, FieldDef, LlmExtractor } from "@/features/extraction";
import { SttError } from "@/features/speech";
import { createFakeSpeech } from "@/features/speech/testing";
import { assembleFieldList } from "../lib/field-list";
import { createPipelineDriver } from "../lib/pipeline-driver";

const fields = assembleFieldList({ categories: ["Coat"], collections: ["SS24"] });

/** Lets the driver's pending engine and extractor promises land. */
async function flush(): Promise<void> {
  for (let index = 0; index < 20; index += 1) await Promise.resolve();
}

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

/** A fake extractor answering one run record (or the promise of one), recording what it was asked. */
function fakeExtractor(
  answer: ExtractionRun | Promise<ExtractionRun>,
  seen: { transcript: string; fields: readonly FieldDef[] }[],
): LlmExtractor {
  return {
    warm: async () => {},
    extract: async (transcript, offered) => {
      seen.push({ transcript, fields: offered });

      return answer;
    },
  };
}

describe("the pipeline state machine", () => {
  it("drives the whole flow over the fake speech engine and a fake extractor", async () => {
    const speech = createFakeSpeech();
    const seen: { transcript: string; fields: readonly FieldDef[] }[] = [];
    const driver = createPipelineDriver({
      engine: speech.engine,
      extractor: fakeExtractor(
        extractionRun({ candidates: { silhouette: "  wide   lapel " } }),
        seen,
      ),
      fields,
    });

    driver.start();
    await flush();
    expect(driver.getState().phase).toBe("transcribing");

    speech.emit({ type: "slice-settled", sliceIndex: 0, text: "A coat with a wide lapel" });
    driver.stop();
    await flush();

    const state = driver.getState();
    expect(state.phase).toBe("ready");
    expect(state.transcript?.text).toBe("A coat with a wide lapel");
    // The rule-owned Category and the model's Silhouette, merged after one
    // normalization (the model's spacing collapsed) and validation.
    expect(state.candidates).toEqual({ categoryId: "Coat", silhouette: "wide lapel" });
    expect(state.rejected).toEqual([]);
    expect(seen).toEqual([{ transcript: "A coat with a wide lapel", fields }]);
    driver.dispose();
  });

  it("keeps a rejected value's raw text beside its reason", async () => {
    const speech = createFakeSpeech();
    const overLong = "s".repeat(121);
    const driver = createPipelineDriver({
      engine: speech.engine,
      extractor: fakeExtractor(extractionRun({ candidates: { silhouette: overLong } }), []),
      fields,
    });

    driver.start();
    await flush();
    speech.emit({ type: "slice-settled", sliceIndex: 0, text: "A coat" });
    driver.stop();
    await flush();

    expect(driver.getState().phase).toBe("ready");
    expect(driver.getState().candidates).toEqual({ categoryId: "Coat" });
    expect(driver.getState().rejected).toEqual([
      { key: "silhouette", value: overLong, reason: "too-long" },
    ]);
    driver.dispose();
  });

  it("keeps the raw emitted text when normalization would change a rejected value", async () => {
    const speech = createFakeSpeech();
    const raw = `  ${"s".repeat(121)}  `;
    const driver = createPipelineDriver({
      engine: speech.engine,
      extractor: fakeExtractor(extractionRun({ candidates: { silhouette: raw } }), []),
      fields,
    });

    driver.start();
    await flush();
    speech.emit({ type: "slice-settled", sliceIndex: 0, text: "A coat" });
    driver.stop();
    await flush();

    expect(driver.getState().rejected).toEqual([
      { key: "silhouette", value: raw, reason: "too-long" },
    ]);
    driver.dispose();
  });

  it("degrades to the rule-owned rows only when the extractor fails", async () => {
    const speech = createFakeSpeech();
    const driver = createPipelineDriver({
      engine: speech.engine,
      extractor: fakeExtractor(
        extractionRun({
          error: { stage: "init", message: "The extraction model could not load." },
        }),
        [],
      ),
      fields,
    });

    driver.start();
    await flush();
    speech.emit({ type: "slice-settled", sliceIndex: 0, text: "A coat for SS24" });
    driver.stop();
    await flush();

    const state = driver.getState();
    expect(state.phase).toBe("degraded");
    expect(state.candidates).toEqual({ categoryId: "Coat", collectionId: "SS24" });
    expect(state.manualFields).toEqual(["silhouette", "neckline", "sleeveType"]);
    expect(state.llmError).toEqual({
      stage: "init",
      message: "The extraction model could not load.",
    });
    driver.dispose();
  });

  it("takes the nothing-to-add exit when neither pass proposes a value", async () => {
    const speech = createFakeSpeech();
    const driver = createPipelineDriver({
      engine: speech.engine,
      extractor: fakeExtractor(extractionRun({ candidates: {} }), []),
      fields,
    });

    driver.start();
    await flush();
    speech.emit({ type: "slice-settled", sliceIndex: 0, text: "Quietly made" });
    driver.stop();
    await flush();

    expect(driver.getState().phase).toBe("nothing-to-add");
    expect(driver.getState().candidates).toEqual({});
    expect(driver.getState().rejected).toEqual([]);
    driver.dispose();
  });

  it("takes the speech-error exit when the engine reports a failure", async () => {
    const speech = createFakeSpeech();
    const driver = createPipelineDriver({
      engine: speech.engine,
      extractor: fakeExtractor(extractionRun({ candidates: {} }), []),
      fields,
    });

    driver.start();
    await flush();
    speech.emit({ type: "error", error: new SttError("engine", "The microphone stopped.") });

    expect(driver.getState().phase).toBe("speech-error");
    expect(driver.getState().error).toEqual({
      stage: "engine",
      message: "The microphone stopped.",
    });
    driver.dispose();
  });

  it("makes a late extractor result inert once the run is dismissed", async () => {
    const speech = createFakeSpeech();
    let answer!: (run: ExtractionRun) => void;
    const held = new Promise<ExtractionRun>((resolve) => {
      answer = resolve;
    });
    const driver = createPipelineDriver({
      engine: speech.engine,
      extractor: fakeExtractor(held, []),
      fields,
    });

    driver.start();
    await flush();
    speech.emit({ type: "slice-settled", sliceIndex: 0, text: "A coat" });
    driver.stop();
    await flush();

    // The rule-owned rows have landed and the model is still reading.
    expect(driver.getState().phase).toBe("sorting");
    expect(driver.getState().ruleCandidates).toEqual({ categoryId: "Coat" });

    driver.dismiss();
    answer(extractionRun({ candidates: { silhouette: "Wide lapel" } }));
    await flush();

    expect(driver.getState().phase).toBe("idle");
    expect(driver.getState().candidates).toEqual({});
    driver.dispose();
  });

  it("cancels speech when a live run is dismissed while transcribing", async () => {
    const speech = createFakeSpeech();
    const driver = createPipelineDriver({
      engine: speech.engine,
      extractor: fakeExtractor(extractionRun({ candidates: {} }), []),
      fields,
    });

    driver.start();
    await flush();
    expect(driver.getState().phase).toBe("transcribing");

    driver.dismiss();
    await flush();

    expect(driver.getState().phase).toBe("idle");
    expect(speech.engineCalls).toContain("cancel");
    driver.dispose();
  });

  it("does not let an engine transcript after a dismiss enter the next run", async () => {
    const speech = createFakeSpeech();
    const seen: { transcript: string; fields: readonly FieldDef[] }[] = [];
    const driver = createPipelineDriver({
      engine: speech.engine,
      extractor: fakeExtractor(extractionRun({ candidates: {} }), seen),
      fields,
    });

    driver.start();
    await flush();
    driver.dismiss();

    // A stale engine fact from the dismissed run arrives while no run is live.
    speech.emit({
      type: "transcript",
      transcript: { text: "Stale coat", segments: [], language: "en", audioMs: 0, finalizeMs: 0 },
    });

    driver.start();
    await flush();
    speech.emit({ type: "slice-settled", sliceIndex: 0, text: "A coat" });
    driver.stop();
    await flush();

    expect(driver.getState().transcript?.text).toBe("A coat");
    expect(seen.map((entry) => entry.transcript)).toEqual(["A coat"]);
    driver.dispose();
  });

  it("notifies a subscribed listener once per distinct state", async () => {
    const speech = createFakeSpeech();
    const driver = createPipelineDriver({
      engine: speech.engine,
      extractor: fakeExtractor(extractionRun({ candidates: {} }), []),
      fields,
    });
    const heard: string[] = [];

    driver.subscribe((state) => heard.push(state.phase));
    driver.start();
    // A second start while starting settles into the same state reference:
    // the listener hears that state once, not once per dispatch.
    driver.start();

    expect(heard).toEqual(["starting"]);

    await flush();
    expect(heard).toEqual(["starting", "transcribing"]);
    driver.dispose();
  });

  it("hands a settled Transcript straight to the passes without touching the engine", async () => {
    const speech = createFakeSpeech();
    const seen: { transcript: string; fields: readonly FieldDef[] }[] = [];
    const driver = createPipelineDriver({
      engine: speech.engine,
      extractor: fakeExtractor(extractionRun({ candidates: { silhouette: "Wide lapel" } }), seen),
      fields,
    });

    const runId = driver.submitTranscript({
      text: "A coat with a wide lapel",
      segments: [],
      language: "en",
      audioMs: 0,
      finalizeMs: 0,
    });

    expect(runId).toBe(1);
    expect(runId).toBe(driver.getState().runId);

    // The rule pass has already run; the model is still reading.
    expect(driver.getState().phase).toBe("sorting");
    expect(driver.getState().ruleCandidates).toEqual({ categoryId: "Coat" });

    await flush();

    const state = driver.getState();
    expect(state.phase).toBe("ready");
    expect(state.candidates).toEqual({ categoryId: "Coat", silhouette: "Wide lapel" });
    expect(seen.map((entry) => entry.transcript)).toEqual(["A coat with a wide lapel"]);
    expect(speech.engineCalls).toEqual([]);
    driver.dispose();
  });

  it("makes a late result from a dismissed submitted Transcript arrive nowhere", async () => {
    const speech = createFakeSpeech();
    let answer!: (run: ExtractionRun) => void;
    const held = new Promise<ExtractionRun>((resolve) => {
      answer = resolve;
    });
    const driver = createPipelineDriver({
      engine: speech.engine,
      extractor: fakeExtractor(held, []),
      fields,
    });

    driver.submitTranscript({
      text: "A coat",
      segments: [],
      language: "en",
      audioMs: 0,
      finalizeMs: 0,
    });
    driver.dismiss();
    answer(extractionRun({ candidates: { silhouette: "Wide lapel" } }));
    await flush();

    expect(driver.getState().phase).toBe("idle");
    expect(driver.getState().candidates).toEqual({});
    driver.dispose();
  });
});
