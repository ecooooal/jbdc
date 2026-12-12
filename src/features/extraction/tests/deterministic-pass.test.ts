import { runDeterministicPass, type FieldDef } from "../index";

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
  options: ["Coat", "Dress"],
});

const collection = field({
  key: "collectionId",
  kind: "choice",
  authority: "rule",
  rule: "collection",
  options: ["SS24"],
});

const silhouette = field({ key: "silhouette", kind: "line" });

describe("runDeterministicPass", () => {
  it("proposes candidates for the rule-owned fields only", () => {
    expect(
      runDeterministicPass("A cream wool coat for the SS24 season.", [
        category,
        collection,
        silhouette,
      ]),
    ).toEqual({ categoryId: "Coat", collectionId: "SS24" });
  });

  it("emits the live taxonomy name, not the transcript's casing or spacing", () => {
    const woolCoat = field({
      key: "categoryId",
      kind: "choice",
      authority: "rule",
      rule: "category",
      options: ["Wool Coat", "Coat"],
    });

    expect(runDeterministicPass("a WOOL   coat", [woolCoat])).toEqual({
      categoryId: "Wool Coat",
    });
  });

  it("omits a rule-owned field whose live names are absent", () => {
    expect(runDeterministicPass("a silk blouse", [category, collection])).toEqual({});
  });

  it("never proposes a field the model owns", () => {
    const llmChoice = field({
      key: "categoryId",
      kind: "choice",
      authority: "llm",
      options: ["Coat"],
    });

    expect(runDeterministicPass("a coat", [llmChoice])).toEqual({});
  });

  it("matches whole names only", () => {
    expect(runDeterministicPass("a raincoat", [category])).toEqual({});
  });

  it("is generic over the field list", () => {
    const fabric = field({
      key: "fabric",
      kind: "choice",
      authority: "rule",
      rule: "fabric",
      options: ["Linen", "Silk"],
    });

    expect(runDeterministicPass("made of linen", [fabric])).toEqual({ fabric: "Linen" });
  });

  it("matches a Collection by its spoken name even when the Collection carries a year", () => {
    // The taxonomy displays "Spring (2027)"; the field list offers only the name.
    const spring = field({
      key: "collectionId",
      kind: "choice",
      authority: "rule",
      rule: "collection",
      options: ["Spring"],
    });

    expect(runDeterministicPass("a coat from spring", [spring])).toEqual({
      collectionId: "Spring",
    });
  });

  it("matches a Collection without a year by its plain name", () => {
    const resort = field({
      key: "collectionId",
      kind: "choice",
      authority: "rule",
      rule: "collection",
      options: ["Resort"],
    });

    expect(runDeterministicPass("a resort dress", [resort])).toEqual({ collectionId: "Resort" });
  });

  it("proposes nothing from an empty transcript", () => {
    expect(runDeterministicPass("   ", [category, collection])).toEqual({});
  });
});
