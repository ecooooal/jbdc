import { formatDictationRun } from "../index";
import type { DictationRun } from "../index";
import { rawFinalPreview, RAW_FINAL_PREVIEW_CHARACTERS } from "../lib/dictation-run";

const RUN: DictationRun = {
  audioMs: 15_000,
  activationMs: 400,
  firstSpeechMs: 600,
  finalizeMs: 1_800,
  draftCount: 3,
  sliceCount: 2,
  sliceEndReasons: ["silence", "end_of_stream"],
  rawFinalCharacters: 16,
  rawFinalPreview: "Bias cut in silk",
  settings: { drafts: true, maxSliceSeconds: 15, audioSource: 6, minAvgLogprob: null },
};

describe("the dictation run's line", () => {
  test("one run is one structured line whose JSON is the whole run", () => {
    const line = formatDictationRun(RUN);
    const prefix = "[dictation] ";

    expect(line.startsWith(prefix)).toBe(true);
    expect(line.split("\n")).toHaveLength(1);
    expect(JSON.parse(line.slice(prefix.length))).toEqual(RUN);
  });

  test("a newline in the raw final text stays inside the one JSON line", () => {
    const line = formatDictationRun({ ...RUN, rawFinalPreview: "Bias cut\nin silk" });

    expect(line.split("\n")).toHaveLength(1);
    expect(JSON.parse(line.slice("[dictation] ".length)).rawFinalPreview).toBe("Bias cut\nin silk");
  });
});

describe("the raw final preview", () => {
  test("keeps a short final whole", () => {
    expect(rawFinalPreview("  Bias cut in silk  ")).toBe("Bias cut in silk");
  });

  test("keeps exactly the cap and elides past it", () => {
    const atCap = "a".repeat(RAW_FINAL_PREVIEW_CHARACTERS);
    const pastCap = "a".repeat(RAW_FINAL_PREVIEW_CHARACTERS + 1);

    expect(rawFinalPreview(atCap)).toBe(atCap);
    expect(rawFinalPreview(pastCap)).toBe(`${atCap}…`);
  });

  test("counts characters, not UTF-16 code units", () => {
    const atCap = "🧵".repeat(RAW_FINAL_PREVIEW_CHARACTERS);

    expect(rawFinalPreview(atCap)).toBe(atCap);
    expect(rawFinalPreview(`${atCap}🧵`)).toBe(`${atCap}…`);
  });
});
