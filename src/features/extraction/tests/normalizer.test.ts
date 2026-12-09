import { normalizeCandidates, type FieldDef } from "../index";

function field(overrides: Pick<FieldDef, "key" | "kind"> & Partial<FieldDef>): FieldDef {
  return {
    label: overrides.key,
    authority: "llm",
    hint: "",
    ...overrides,
  };
}

const category = field({
  key: "categoryId",
  kind: "choice",
  authority: "rule",
  rule: "category",
  options: ["Outerwear", "Dress"],
});

const description = field({ key: "description", kind: "paragraph" });

describe("normalizeCandidates", () => {
  it("canonicalizes a typed taxonomy name to the live spelling", () => {
    expect(normalizeCandidates({ categoryId: "outerwear" }, [category])).toEqual({
      categoryId: "Outerwear",
    });
  });

  it("matches a live taxonomy name whatever its casing", () => {
    expect(normalizeCandidates({ categoryId: "DReSs" }, [category])).toEqual({
      categoryId: "Dress",
    });
  });

  it("trims and collapses whitespace in a text value", () => {
    expect(
      normalizeCandidates({ description: "  a   cream  wool  coat  " }, [description]),
    ).toEqual({ description: "a cream wool coat" });
  });

  it("canonicalizes a choice whose typed name carries extra whitespace", () => {
    expect(normalizeCandidates({ categoryId: "  outerwear  " }, [category])).toEqual({
      categoryId: "Outerwear",
    });
  });

  it("keeps an unmatched choice's text so the validator can reject it", () => {
    expect(normalizeCandidates({ categoryId: "  velvet   gown " }, [category])).toEqual({
      categoryId: "velvet gown",
    });
  });

  it("does not mutate the candidates it reads", () => {
    const candidates = { categoryId: "outerwear" };

    normalizeCandidates(candidates, [category]);

    expect(candidates).toEqual({ categoryId: "outerwear" });
  });
});
