import { assembleFieldList } from "../lib/field-list";

describe("assembleFieldList", () => {
  it("assembles the initial field list from the designs exports and the live taxonomy names", () => {
    expect(assembleFieldList({ categories: ["Coat", "Dress"], collections: ["SS24"] })).toEqual([
      {
        key: "silhouette",
        label: "Silhouette",
        kind: "line",
        authority: "llm",
        hint: "Overall clothing shape",
      },
      {
        key: "neckline",
        label: "Neckline",
        kind: "line",
        authority: "llm",
        hint: "Neckline design",
      },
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
        options: ["Coat", "Dress"],
        authority: "rule",
        rule: "category",
        hint: "Category",
      },
      {
        key: "collectionId",
        label: "Collection",
        kind: "choice",
        options: ["SS24"],
        authority: "rule",
        rule: "collection",
        hint: "Collection",
      },
    ]);
  });

  it("carries the live names as options, never ids, and copies them", () => {
    const categories = ["Coat"];
    const assembled = assembleFieldList({ categories, collections: [] });

    categories.push("Dress");

    expect(assembled.find((field) => field.key === "categoryId")?.options).toEqual(["Coat"]);
    expect(assembled.find((field) => field.key === "collectionId")?.options).toEqual([]);
  });
});
