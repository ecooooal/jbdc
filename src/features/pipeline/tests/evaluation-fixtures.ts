import type { Candidates, FieldDef } from "@/features/extraction";
import type { Transcript } from "@/features/speech";
import type { EvaluationRecord } from "../lib/evaluation";

/**
 * Stored evaluation records: ten held-out fixture records, each a settled
 * Transcript beside the gold candidate set its words name, and four terse
 * captures beside them. The held-out split manifest (`held-out-split.ts`)
 * pins each of the ten's name and the SHA-256 of its canonical Transcript
 * JSON; the harness validates the manifest against these records. The terse
 * captures sit outside the frozen split: they join the corpus so the next
 * measurement sees the fragment failures that started this work, and they are
 * never part of the once-measured held-out ten.
 */
export const EVALUATION_FIELDS: readonly FieldDef[] = [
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
  {
    key: "collectionId",
    label: "Collection",
    kind: "choice",
    authority: "rule",
    rule: "collection",
    options: ["SS24", "AW23"],
    hint: "Season collection",
  },
];

function transcript(text: string, audioMs: number, finalizeMs: number): Transcript {
  return {
    text,
    segments: [{ text, t0: 0, t1: audioMs / 10, sliceIndex: 0 }],
    language: "en",
    audioMs,
    finalizeMs,
  };
}

function record(
  name: string,
  text: string,
  audioMs: number,
  finalizeMs: number,
  gold: Candidates,
): EvaluationRecord {
  return { name, transcript: transcript(text, audioMs, finalizeMs), gold };
}

/** The ten frozen held-out records the split manifest pins. */
export const HELD_OUT_RECORDS: readonly EvaluationRecord[] = [
  record(
    "corpus-001",
    "A relaxed A-line wool coat with a wide boat neckline and dropped-shoulder long sleeves, from the SS24 collection.",
    6_200,
    340,
    {
      silhouette: "Relaxed A-line",
      neckline: "Wide boat neck",
      sleeveType: "Dropped shoulder, long",
      categoryId: "Coat",
      collectionId: "SS24",
    },
  ),
  record("corpus-002", "A slip dress with a cowl neckline.", 2_100, 210, {
    neckline: "Cowl",
    categoryId: "Dress",
  }),
  record("corpus-003", "Something quiet in cream wool.", 1_800, 190, {}),
  record(
    "corpus-004",
    "A fitted blazer-style coat with a shawl collar and bracelet sleeves.",
    4_400,
    280,
    {
      silhouette: "Fitted",
      neckline: "Shawl collar",
      sleeveType: "Bracelet",
      categoryId: "Coat",
    },
  ),
  record(
    "corpus-005",
    "An empire-line evening dress with thin straps and a sweetheart neckline, from AW23.",
    5_300,
    310,
    {
      silhouette: "Empire line",
      neckline: "Sweetheart",
      categoryId: "Dress",
      collectionId: "AW23",
    },
  ),
  record("corpus-006", "A straight-cut coat, double-breasted, with raglan sleeves.", 3_900, 260, {
    silhouette: "Straight cut",
    sleeveType: "Raglan",
    categoryId: "Coat",
  }),
  record(
    "corpus-007",
    "A wrap dress in floral silk with flutter sleeves and a V-neck.",
    4_100,
    275,
    {
      silhouette: "Wrap",
      neckline: "V-neck",
      sleeveType: "Flutter",
      categoryId: "Dress",
    },
  ),
  record(
    "corpus-008",
    "An oversized wool coat with a high funnel neck and cuffed long sleeves.",
    4_800,
    295,
    {
      silhouette: "Oversized",
      neckline: "Funnel neck",
      sleeveType: "Cuffed, long",
      categoryId: "Coat",
    },
  ),
  record(
    "corpus-009",
    "A bias-cut slip dress with spaghetti straps, from the SS24 collection.",
    3_600,
    240,
    {
      silhouette: "Bias cut",
      categoryId: "Dress",
      collectionId: "SS24",
    },
  ),
  record(
    "corpus-010",
    "A belted shirt dress with a stand collar and three-quarter sleeves.",
    4_200,
    270,
    {
      silhouette: "Belted",
      neckline: "Stand collar",
      sleeveType: "Three-quarter",
      categoryId: "Dress",
    },
  ),
];

/**
 * The four terse, punctuated captures of the shape Whisper actually emits:
 * fragments carrying a field's name and value as separate sentences. They are
 * not in the held-out ten; they join the corpus so a measurement sees the
 * fragment failures the review sheet's first defect reports came from.
 */
export const TERSE_RECORDS: readonly EvaluationRecord[] = [
  record("corpus-011", "Sleeveless.", 900, 120, { sleeveType: "Sleeveless" }),
  record("corpus-012", "Neckline. low", 1_000, 130, { neckline: "Low" }),
  record("corpus-013", "Silhouette. wrap.", 1_100, 140, { silhouette: "Wrap" }),
  record("corpus-014", "Sleeve type. three quarter.", 1_200, 150, {
    sleeveType: "Three quarter",
  }),
];

/** The whole stored corpus: the ten frozen held-out records with the terse captures beside them. */
export const EVALUATION_CORPUS: readonly EvaluationRecord[] = [
  ...HELD_OUT_RECORDS,
  ...TERSE_RECORDS,
];
