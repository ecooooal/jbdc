import {
  WHISPER_LEXICON,
  WHISPER_PROMPT_TOKEN_BUDGET,
  estimateWhisperTokens,
  renderWhisperLexiconPrompt,
} from "../lib/whisper-lexicon";

describe("the whisper-lexicon", () => {
  test("carries the Owner's seed terms verbatim", () => {
    expect(WHISPER_LEXICON.map((entry) => entry.term)).toEqual([
      "silhouette",
      "neckline",
      "sleeve type",
      "garment details",
      "size range",
      "measurements",
      "construction notes",
      "concept",
      "mood",
      "inspiration",
      "intended feeling",
      "audience",
      "styling",
      "palette",
      "material",
      "color",
      "role",
      "description",
    ]);
  });

  test("records the role field's common values beside its term", () => {
    const role = WHISPER_LEXICON.find((entry) => entry.term === "role");

    expect(role?.values).toEqual(["main", "secondary", "other"]);
  });

  test("the render carries every whisper-lexicon entry", () => {
    const prompt = renderWhisperLexiconPrompt();

    for (const entry of WHISPER_LEXICON) {
      expect(prompt).toContain(entry.term);
    }
  });

  test("the render stays under the prompt's token budget", () => {
    const estimate = estimateWhisperTokens(renderWhisperLexiconPrompt());

    expect(estimate).toBeLessThan(WHISPER_PROMPT_TOKEN_BUDGET);
  });

  test("the render opens with its style-setting frame, never an unframed bare list", () => {
    expect(renderWhisperLexiconPrompt()).toMatch(/^Fashion design notes: .*[.]$/);
  });

  test("the render joins a custom table as one flowing fragment", () => {
    expect(renderWhisperLexiconPrompt([{ term: "mood" }])).toBe("Fashion design notes: mood.");
    expect(renderWhisperLexiconPrompt([{ term: "mood" }, { term: "palette" }])).toBe(
      "Fashion design notes: mood and palette.",
    );
    expect(
      renderWhisperLexiconPrompt([{ term: "mood" }, { term: "palette" }, { term: "material" }]),
    ).toBe("Fashion design notes: mood, palette, and material.");
  });

  test("the render carries no entry's values", () => {
    const prompt = renderWhisperLexiconPrompt();

    expect(prompt).not.toContain("secondary");
  });
});
