import { createHash } from "node:crypto";
import type { Candidates, FieldDef } from "@/features/extraction";
import type { Transcript } from "@/features/speech";
import {
  evaluateExtractions,
  formatEvaluationReport,
  runEvaluation,
  wilsonInterval,
  type EvaluationRecord,
  type PredictedExtraction,
} from "../lib/evaluation";
import {
  EVALUATION_CORPUS,
  EVALUATION_FIELDS,
  HELD_OUT_RECORDS,
  TERSE_RECORDS,
} from "./evaluation-fixtures";
import { HELD_OUT_SPLIT, heldOutNames, validateHeldOutSplit } from "../lib/held-out-split";

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

const FIELDS: readonly FieldDef[] = [
  {
    key: "silhouette",
    label: "Silhouette",
    kind: "line",
    authority: "llm",
    hint: "Overall clothing shape",
  },
  { key: "neckline", label: "Neckline", kind: "line", authority: "llm", hint: "Neckline design" },
  {
    key: "sleeveType",
    label: "Sleeve type",
    kind: "line",
    authority: "llm",
    hint: "Sleeve construction",
  },
  {
    key: "categoryId",
    label: "Category",
    kind: "choice",
    authority: "rule",
    rule: "category",
    options: ["Coat", "Dress"],
    hint: "Garment type",
  },
];

function transcript(text: string): Transcript {
  return {
    text,
    segments: [{ text, t0: 0, t1: 100, sliceIndex: 0 }],
    language: "en",
    audioMs: 1_000,
    finalizeMs: 100,
  };
}

function input(
  name: string,
  gold: Candidates,
  predicted: Partial<PredictedExtraction> = {},
): { record: EvaluationRecord; predicted: PredictedExtraction } {
  return {
    record: { name, transcript: transcript(name), gold },
    predicted: {
      candidates: {},
      abstainedFields: [],
      rejectedFields: [],
      error: null,
      ...predicted,
    },
  };
}

const context = {
  owner: "the Owner",
  device: "Redmi Note 13 4G (6 GB)",
  heldOutNames: new Set(["rec-1", "rec-3"]),
};

describe("evaluateExtractions", () => {
  it("reports per-field precision and recall, never an average", () => {
    const report = evaluateExtractions(
      [
        input(
          "rec-1",
          { silhouette: "A-line", neckline: "Cowl" },
          {
            candidates: { silhouette: "A-line", neckline: "Boat" },
          },
        ),
        input(
          "rec-2",
          { silhouette: "Straight" },
          {
            candidates: { silhouette: "Straight", neckline: "Cowl" },
          },
        ),
        input("rec-3", { silhouette: "Wrap" }, { candidates: { silhouette: "Wrap" } }),
      ],
      FIELDS,
      context,
    );

    expect(report.perField).toEqual([
      {
        field: "silhouette",
        precision: 1,
        recall: 1,
        truePositives: 3,
        falsePositives: 0,
        falseNegatives: 0,
      },
      {
        field: "neckline",
        precision: 0,
        recall: 0,
        truePositives: 0,
        falsePositives: 2,
        falseNegatives: 1,
      },
      {
        field: "sleeveType",
        precision: null,
        recall: null,
        truePositives: 0,
        falsePositives: 0,
        falseNegatives: 0,
      },
      {
        field: "categoryId",
        precision: null,
        recall: null,
        truePositives: 0,
        falsePositives: 0,
        falseNegatives: 0,
      },
    ]);
  });

  it("counts both-empty fields as correct, in no denominator, and says so", () => {
    const report = evaluateExtractions(
      [input("rec-3", { silhouette: "Wrap" }, { candidates: { silhouette: "Wrap" } })],
      FIELDS,
      context,
    );

    expect(report.allCorrect).toMatchObject({ correct: 1, total: 1, rate: 1 });
    expect(report.bothEmptyCountsAsCorrect).toBe(true);
    expect(formatEvaluationReport(report, context)).toContain(
      "Both-empty fields count as correct.",
    );
  });

  it("reports record-level all-correct and the held-out split with a Wilson interval", () => {
    const report = evaluateExtractions(
      [
        input("rec-1", { silhouette: "A-line" }, { candidates: { silhouette: "Empire" } }),
        input("rec-2", { silhouette: "Straight" }, { candidates: { silhouette: "Straight" } }),
        input("rec-3", { silhouette: "Wrap" }, { candidates: { silhouette: "Wrap" } }),
      ],
      FIELDS,
      context,
    );

    expect(report.allCorrect).toMatchObject({ correct: 2, total: 3 });
    expect(report.heldOut.correct).toBe(1);
    expect(report.heldOut.total).toBe(2);
    expect(report.heldOut.rate).toBe(0.5);
    expect(report.heldOut.wilson?.low).toBeCloseTo(0.095, 2);
    expect(report.heldOut.wilson?.high).toBeCloseTo(0.906, 2);
  });

  it("classifies every failure into exactly one of the ten classes", () => {
    const report = evaluateExtractions(
      [
        input("omitted", { silhouette: "A-line" }),
        input("hallucinated", {}, { candidates: { neckline: "Cowl" } }),
        input(
          "wrong-field",
          { silhouette: "Wrap", neckline: "V-neck" },
          {
            candidates: { silhouette: "V-neck", neckline: "V-neck" },
          },
        ),
        input(
          "granularity",
          { neckline: "Wide boat neck" },
          { candidates: { neckline: "Boat neck" } },
        ),
        input(
          "normalization",
          { silhouette: "Relaxed A-line" },
          {
            candidates: { silhouette: "relaxed a-line." },
          },
        ),
        input("choice", { categoryId: "Coat" }, { candidates: { categoryId: "Dress" } }),
        input("rejected", { silhouette: "A-line" }, { rejectedFields: ["silhouette"] }),
        input("echo", {}, { candidates: { neckline: "Neckline design" } }),
        input("timeout", { silhouette: "A-line" }, { error: "timeout" }),
        input("truncated", { neckline: "Cowl" }, { error: "truncated-or-unparseable" }),
      ],
      FIELDS,
      { ...context, heldOutNames: new Set() },
    );

    expect(report.failures).toHaveLength(10);
    expect(report.failuresByClass).toEqual({
      "hallucinated-value": 1,
      "omitted-value": 1,
      "wrong-field": 1,
      "wrong-granularity": 1,
      "normalization-mismatch": 1,
      "choice-mismatch": 1,
      "rejected-by-validator": 1,
      "truncated-or-unparseable": 1,
      "echo-of-the-schema-or-hint": 1,
      timeout: 1,
    });
    expect(report.failures.map((failure) => [failure.record, failure.field])).toEqual([
      ["omitted", "silhouette"],
      ["hallucinated", "neckline"],
      ["wrong-field", "silhouette"],
      ["granularity", "neckline"],
      ["normalization", "silhouette"],
      ["choice", "categoryId"],
      ["rejected", "silhouette"],
      ["echo", "neckline"],
      ["timeout", "silhouette"],
      ["truncated", "neckline"],
    ]);
  });

  it("classifies a run error on a record with no gold as one record-level failure", () => {
    const report = evaluateExtractions(
      [input("rec-empty", {}, { error: "timeout" })],
      FIELDS,
      context,
    );

    expect(report.failures).toEqual([{ record: "rec-empty", failureClass: "timeout" }]);
    expect(report.allCorrect).toMatchObject({ correct: 0, total: 1, rate: 0 });
  });

  it("tracks abstentions separately from failures, as recall misses", () => {
    const report = evaluateExtractions(
      [
        input(
          "rec-1",
          { silhouette: "A-line" },
          {
            abstainedFields: ["silhouette"],
          },
        ),
      ],
      FIELDS,
      context,
    );

    expect(report.abstentions).toEqual([{ record: "rec-1", field: "silhouette" }]);
    expect(report.failures).toEqual([]);
    expect(report.perField[0]).toMatchObject({ recall: 0, falseNegatives: 1 });
    expect(report.allCorrect.correct).toBe(0);
  });

  it("answers a null Wilson interval and null rates over no records", () => {
    const report = evaluateExtractions([], FIELDS, context);

    expect(wilsonInterval(0, 0)).toBeNull();
    expect(report.allCorrect).toEqual({ correct: 0, total: 0, rate: null, wilson: null });
    expect(report.heldOut).toEqual({ correct: 0, total: 0, rate: null, wilson: null });
  });

  it("names the Owner, the device, and the split beside the number", () => {
    const report = evaluateExtractions(
      [input("rec-1", { silhouette: "A-line" }, { candidates: { silhouette: "A-line" } })],
      FIELDS,
      context,
    );

    const headline = formatEvaluationReport(report, context).split("\n")[0];

    expect(headline).toContain("the Owner");
    expect(headline).toContain("Redmi Note 13 4G (6 GB)");
    expect(headline).toContain("1 held-out record");
    expect(headline).toContain("1/1 all-correct");
  });
});

describe("runEvaluation", () => {
  it("replays each stored Transcript through the extractor in order and scores it", async () => {
    const seen: string[] = [];
    const goldByText = new Map(
      HELD_OUT_RECORDS.map((record) => [record.transcript.text, record.gold]),
    );

    const report = await runEvaluation(
      HELD_OUT_RECORDS,
      EVALUATION_FIELDS,
      async (transcriptText) => {
        seen.push(transcriptText);
        return {
          candidates: goldByText.get(transcriptText) ?? {},
          abstainedFields: [],
          rejectedFields: [],
          error: null,
        };
      },
      {
        owner: "the Owner",
        device: "Redmi Note 13 4G (6 GB)",
        heldOutNames: heldOutNames(HELD_OUT_SPLIT),
      },
      sha256,
    );

    expect(seen).toEqual(HELD_OUT_RECORDS.map((record) => record.transcript.text));
    expect(report.allCorrect).toMatchObject({ correct: 10, total: 10, rate: 1 });
    expect(report.heldOut).toMatchObject({ correct: 10, total: 10, rate: 1 });
    expect(report.failures).toEqual([]);
  });

  it("refuses a corpus that no longer matches the frozen split, before any replay", async () => {
    const seen: string[] = [];
    const altered = HELD_OUT_RECORDS.map((record, index) =>
      index === 0
        ? { ...record, transcript: { ...record.transcript, text: "Changed words entirely." } }
        : record,
    );

    await expect(
      runEvaluation(
        altered,
        EVALUATION_FIELDS,
        async (transcriptText) => {
          seen.push(transcriptText);
          return {
            candidates: {},
            abstainedFields: [],
            rejectedFields: [],
            error: null,
          };
        },
        {
          owner: "the Owner",
          device: "Redmi Note 13 4G (6 GB)",
          heldOutNames: heldOutNames(HELD_OUT_SPLIT),
        },
        sha256,
      ),
    ).rejects.toThrow("corpus-001's Transcript no longer matches its frozen pin.");

    expect(seen).toEqual([]);
  });
});

describe("the terse corpus records", () => {
  it("joins the corpus outside the frozen held-out split", () => {
    expect(TERSE_RECORDS.map((record) => record.transcript.text)).toEqual([
      "Sleeveless.",
      "Neckline. low",
      "Silhouette. wrap.",
      "Sleeve type. three quarter.",
    ]);
    expect(EVALUATION_CORPUS).toHaveLength(HELD_OUT_RECORDS.length + TERSE_RECORDS.length);
    expect(validateHeldOutSplit(HELD_OUT_SPLIT, EVALUATION_CORPUS, sha256)).toEqual([]);
  });

  it("replays the terse transcripts in the corpus with no native model and no extractor assertion", async () => {
    const seen: string[] = [];

    await runEvaluation(
      EVALUATION_CORPUS,
      EVALUATION_FIELDS,
      async (transcriptText) => {
        seen.push(transcriptText);

        return { candidates: {}, abstainedFields: [], rejectedFields: [], error: null };
      },
      {
        owner: "the Owner",
        device: "Redmi Note 13 4G (6 GB)",
        heldOutNames: heldOutNames(HELD_OUT_SPLIT),
      },
      sha256,
    );

    expect(seen).toEqual(EVALUATION_CORPUS.map((record) => record.transcript.text));
    expect(seen).toEqual(
      expect.arrayContaining(TERSE_RECORDS.map((record) => record.transcript.text)),
    );
  });
});

describe("validateHeldOutSplit", () => {
  it("accepts the committed manifest over the stored held-out records", () => {
    expect(validateHeldOutSplit(HELD_OUT_SPLIT, HELD_OUT_RECORDS, sha256)).toEqual([]);
  });

  it("refuses a manifest that no longer freezes ten records", () => {
    const nine = { records: HELD_OUT_SPLIT.records.slice(0, 9) };

    expect(validateHeldOutSplit(nine, HELD_OUT_RECORDS, sha256)).toEqual([
      "The held-out split holds 9 records; it freezes 10.",
    ]);
  });

  it("refuses a record frozen twice and a name no record holds", () => {
    const entries = HELD_OUT_SPLIT.records.map((entry, index) =>
      index === 9 ? { name: "corpus-099", sha256: entry.sha256 } : entry,
    );
    const duplicated = { records: [...entries.slice(0, 9), entries[0]] };

    expect(validateHeldOutSplit({ records: entries }, HELD_OUT_RECORDS, sha256)).toContain(
      "corpus-099 names no stored record.",
    );
    expect(validateHeldOutSplit(duplicated, HELD_OUT_RECORDS, sha256)).toContain(
      "corpus-001 is frozen twice.",
    );
  });

  it("refuses a pin a changed Transcript no longer matches", () => {
    const changed = HELD_OUT_RECORDS.map((record, index) =>
      index === 0
        ? { ...record, transcript: { ...record.transcript, text: "Changed words entirely." } }
        : record,
    );

    expect(validateHeldOutSplit(HELD_OUT_SPLIT, changed, sha256)).toEqual([
      "corpus-001's Transcript no longer matches its frozen pin.",
    ]);
  });
});
