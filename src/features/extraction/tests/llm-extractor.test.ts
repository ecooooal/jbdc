import type { FieldDef } from "../lib/contracts";
import { BENCHMARK_GENERATION_CAP, buildExtractionSchema } from "../lib/benchmark";
import {
  createLlmExtractor,
  type LlmCompletionRequest,
  type LlmCompletionResult,
  type LlmRuntime,
} from "../lib/llm-extractor";

function field(overrides: Pick<FieldDef, "key"> & Partial<FieldDef>): FieldDef {
  return { label: overrides.key, kind: "line", authority: "llm", hint: "", ...overrides };
}

const silhouette = field({
  key: "silhouette",
  label: "Silhouette",
  hint: "Overall clothing shape",
});
const neckline = field({ key: "neckline", label: "Neckline", hint: "Neckline design" });
const sleeveType = field({ key: "sleeveType", label: "Sleeve type", hint: "Sleeve construction" });
const category = field({
  key: "categoryId",
  label: "Category",
  kind: "choice",
  authority: "rule",
  options: ["Outerwear", "Dress"],
});

const FIELDS: readonly FieldDef[] = [silhouette, category, neckline, sleeveType];
const TRANSCRIPT = "A relaxed A-line coat with a wide boat neckline and dropped shoulders.";

function fakeRuntime(result: LlmCompletionResult): {
  runtime: LlmRuntime;
  requests: LlmCompletionRequest[];
} {
  const requests: LlmCompletionRequest[] = [];

  return {
    requests,
    runtime: {
      complete: async (request) => {
        requests.push(request);

        return result;
      },
    },
  };
}

describe("createLlmExtractor", () => {
  it("emits the candidate set the model's answer mentions", async () => {
    const { runtime } = fakeRuntime({
      text: JSON.stringify({ silhouette: "Relaxed A-line", neckline: "Wide boat neck" }),
      truncated: false,
    });
    const extractor = createLlmExtractor(runtime);

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toEqual({
      candidates: { silhouette: "Relaxed A-line", neckline: "Wide boat neck" },
    });
  });

  it("asks the runtime for deterministic decoding under the real schema, transcript last", async () => {
    const { runtime, requests } = fakeRuntime({ text: "{}", truncated: false });
    const extractor = createLlmExtractor(runtime);

    await extractor.extract(TRANSCRIPT, FIELDS);

    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      enable_thinking: false,
      temperature: 0,
      top_k: 1,
      seed: 42,
      n_predict: BENCHMARK_GENERATION_CAP,
    });
    expect(JSON.parse(requests[0].json_schema)).toEqual(buildExtractionSchema(FIELDS));

    const [system, user] = requests[0].messages;
    expect(system.role).toBe("system");
    expect(system.content).toContain("Silhouette: Overall clothing shape");
    expect(system.content).toContain("Neckline: Neckline design");
    expect(system.content).toContain("Sleeve type: Sleeve construction");
    expect(system.content.indexOf("Silhouette")).toBeLessThan(
      system.content.indexOf("Sleeve type"),
    );
    expect(system.content).not.toContain(TRANSCRIPT);
    expect(user).toEqual({ role: "user", content: TRANSCRIPT });
  });

  it("never emits a field the rules pass owns, even when the answer names one", async () => {
    const { runtime } = fakeRuntime({
      text: JSON.stringify({ categoryId: "Outerwear", silhouette: "Relaxed A-line" }),
      truncated: false,
    });
    const extractor = createLlmExtractor(runtime);

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toEqual({
      candidates: { silhouette: "Relaxed A-line" },
    });
  });

  it("drops an abstained field rather than emitting it as a placeholder", async () => {
    const { runtime } = fakeRuntime({
      text: JSON.stringify({
        silhouette: " none ",
        neckline: null,
        sleeveType: "Dropped shoulder",
      }),
      truncated: false,
    });
    const extractor = createLlmExtractor(runtime);

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toEqual({
      candidates: { sleeveType: "Dropped shoulder" },
    });
  });

  it("treats a truncated generation as a hard error, never a partial candidate set", async () => {
    const { runtime } = fakeRuntime({
      text: JSON.stringify({ silhouette: "Relaxed A-line" }),
      truncated: true,
    });
    const extractor = createLlmExtractor(runtime);

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toEqual({
      error: { stage: "generate", message: expect.any(String) },
    });
  });

  it("answers a generate error when the runtime fails", async () => {
    const runtime: LlmRuntime = {
      complete: async () => {
        throw new Error("The model stopped answering.");
      },
    };
    const extractor = createLlmExtractor(runtime);

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toEqual({
      error: { stage: "generate", message: "The model stopped answering." },
    });
  });

  it("answers a parse error for a value that is not a string", async () => {
    const { runtime } = fakeRuntime({
      text: JSON.stringify({ silhouette: 42 }),
      truncated: false,
    });
    const extractor = createLlmExtractor(runtime);

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toEqual({
      error: { stage: "parse", message: expect.any(String) },
    });
  });

  it("answers a parse error rather than a partial candidate set for unreadable text", async () => {
    const { runtime } = fakeRuntime({ text: "not json", truncated: false });
    const extractor = createLlmExtractor(runtime);

    await expect(extractor.extract(TRANSCRIPT, FIELDS)).resolves.toEqual({
      error: { stage: "parse", message: expect.any(String) },
    });
  });
});
