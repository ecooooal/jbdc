import { mergeCandidates } from "../lib/merge";

describe("mergeCandidates", () => {
  it("is the plain union of the two passes' candidate sets", () => {
    expect(
      mergeCandidates({ categoryId: "Coat" }, { silhouette: "A-line", sleeveType: "Long" }),
    ).toEqual({ categoryId: "Coat", silhouette: "A-line", sleeveType: "Long" });
  });

  it("is commutative over the disjoint sets the two passes emit", () => {
    const rule = { categoryId: "Coat" };
    const llm = { silhouette: "A-line" };

    expect(mergeCandidates(rule, llm)).toEqual(mergeCandidates(llm, rule));
  });

  it("is idempotent: merging a pass into the union again changes nothing", () => {
    const rule = { categoryId: "Coat" };
    const llm = { silhouette: "A-line" };
    const merged = mergeCandidates(rule, llm);

    expect(mergeCandidates(merged, rule)).toEqual(merged);
    expect(mergeCandidates(merged, llm)).toEqual(merged);
    expect(mergeCandidates(merged, merged)).toEqual(merged);
  });

  it("mutates neither candidate set it reads", () => {
    const rule = { categoryId: "Coat" };
    const llm = { silhouette: "A-line" };

    mergeCandidates(rule, llm);

    expect(rule).toEqual({ categoryId: "Coat" });
    expect(llm).toEqual({ silhouette: "A-line" });
  });
});
