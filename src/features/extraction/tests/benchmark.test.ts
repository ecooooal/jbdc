import type { FieldDef } from "../lib/contracts";
import {
  benchmarkRunFromTimings,
  buildBenchmarkPrompt,
  buildExtractionSchema,
  formatBenchmarkRun,
  llmOwnedFields,
  parsePeakRssBytes,
} from "../lib/benchmark";
import { LLM_COMPLETION_SETTINGS, LLM_CONTEXT_SETTINGS } from "../lib/llm-settings";
import { DEFAULT_LLM_BUDGET } from "../lib/llm-extractor";

const SETTINGS = { context: LLM_CONTEXT_SETTINGS, completion: LLM_COMPLETION_SETTINGS };
const FIELD_KEYS = ["silhouette", "neckline", "sleeveType"];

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

const FIELDS_WITH_RULE: readonly FieldDef[] = [silhouette, category, neckline, sleeveType];

describe("llmOwnedFields", () => {
  it("selects the LLM-owned fields only, in the given order", () => {
    expect(llmOwnedFields(FIELDS_WITH_RULE)).toEqual([silhouette, neckline, sleeveType]);
  });
});

describe("buildExtractionSchema", () => {
  it("builds the schema over the LLM-owned fields only, every field optional", () => {
    expect(buildExtractionSchema([silhouette, category, neckline, sleeveType])).toEqual({
      type: "object",
      properties: {
        silhouette: { type: "string" },
        neckline: { type: "string" },
        sleeveType: { type: "string" },
      },
      additionalProperties: false,
    });
  });

  it("constrains a choice field to its live options", () => {
    const size = field({ key: "sizeRange", kind: "choice", options: ["Small", "Large"] });

    expect(buildExtractionSchema([size])).toEqual({
      type: "object",
      properties: { sizeRange: { type: "string", enum: ["Small", "Large"] } },
      additionalProperties: false,
    });
  });
});

describe("buildBenchmarkPrompt", () => {
  it("restates every field in prose and keeps the transcript last and separate", () => {
    const prompt = buildBenchmarkPrompt([silhouette, neckline, sleeveType]);

    expect(prompt.system).toContain("Silhouette: Overall clothing shape");
    expect(prompt.system).toContain("Neckline: Neckline design");
    expect(prompt.system).toContain("Sleeve type: Sleeve construction");
    expect(prompt.system.indexOf("Silhouette")).toBeLessThan(prompt.system.indexOf("Sleeve type"));
    expect(prompt.system).toContain('Answer "none" for a field the transcript does not mention.');
    expect(prompt.transcript).toContain("cream wool coat");
    expect(prompt.system).not.toContain(prompt.transcript);
  });
});

describe("benchmarkRunFromTimings", () => {
  it("reads prefill and decode speeds from the prompt and prediction counts and times", () => {
    expect(
      benchmarkRunFromTimings(
        { promptTokens: 100, promptMs: 500, predictedTokens: 40, predictedMs: 2_000 },
        { settings: SETTINGS, fields: FIELDS_WITH_RULE, peakRssBytes: 612_000_000 },
      ),
    ).toEqual({
      promptTokens: 100,
      promptMs: 500,
      prefillTokensPerSecond: 200,
      predictedTokens: 40,
      predictedMs: 2_000,
      decodeTokensPerSecond: 20,
      context: LLM_CONTEXT_SETTINGS,
      completion: LLM_COMPLETION_SETTINGS,
      fieldKeys: FIELD_KEYS,
      peakRssBytes: 612_000_000,
    });
  });

  it("records the completion settings it was given, generation cap included", () => {
    const completion = { ...LLM_COMPLETION_SETTINGS, n_predict: DEFAULT_LLM_BUDGET.generationCap };
    const run = benchmarkRunFromTimings(
      { promptTokens: 100, promptMs: 500, predictedTokens: 40, predictedMs: 2_000 },
      {
        settings: { context: LLM_CONTEXT_SETTINGS, completion },
        fields: FIELDS_WITH_RULE,
        peakRssBytes: 612_000_000,
      },
    );

    expect(run.completion).toEqual(completion);
    expect(run.completion.n_predict).toBe(DEFAULT_LLM_BUDGET.generationCap);
  });

  it("answers zero rather than Infinity for a phase that took no time", () => {
    const run = benchmarkRunFromTimings(
      { promptTokens: 0, promptMs: 0, predictedTokens: 0, predictedMs: 0 },
      { settings: SETTINGS, fields: FIELDS_WITH_RULE, peakRssBytes: null },
    );

    expect(run.prefillTokensPerSecond).toBe(0);
    expect(run.decodeTokensPerSecond).toBe(0);
    expect(run.peakRssBytes).toBeNull();
  });
});

describe("formatBenchmarkRun", () => {
  it("reports one structured line carrying the whole run", () => {
    const run = benchmarkRunFromTimings(
      { promptTokens: 100, promptMs: 500, predictedTokens: 40, predictedMs: 2_000 },
      { settings: SETTINGS, fields: FIELDS_WITH_RULE, peakRssBytes: 612_000_000 },
    );
    const line = formatBenchmarkRun(run);

    expect(line.startsWith("[benchmark] ")).toBe(true);
    expect(JSON.parse(line.slice("[benchmark] ".length))).toEqual(run);
    expect(line).not.toContain("\n");
  });
});

describe("peak RSS", () => {
  const STATUS = ["VmPeak:\t 900000 kB", "VmHWM:\t 612000 kB", "VmRSS:\t 500000 kB"].join("\n");

  it("reads the high-water mark out of the process status, in bytes", () => {
    expect(parsePeakRssBytes(STATUS)).toBe(612_000 * 1024);
  });

  it("answers null when the status names no high-water mark", () => {
    expect(parsePeakRssBytes("VmRSS:\t 500000 kB")).toBeNull();
  });
});
