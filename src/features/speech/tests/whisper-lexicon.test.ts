import { WHISPER_LEXICON } from "../lib/whisper-lexicon";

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
});
