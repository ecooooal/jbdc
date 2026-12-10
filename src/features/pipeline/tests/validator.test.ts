import type { FieldDef } from "@/features/extraction";
import { validateCandidates } from "../lib/validator";

const fields: FieldDef[] = [
  {
    key: "categoryId",
    label: "Category",
    kind: "choice",
    options: ["Coat", "Dress"],
    authority: "rule",
    rule: "category",
    hint: "",
  },
  { key: "silhouette", label: "Silhouette", kind: "line", authority: "llm", hint: "" },
  { key: "description", label: "Description", kind: "paragraph", authority: "llm", hint: "" },
];

describe("validateCandidates", () => {
  it("accepts a value of each field kind that fits", () => {
    expect(
      validateCandidates(
        { categoryId: "Coat", silhouette: "A-line", description: "A cream coat.\nWide lapels." },
        fields,
      ),
    ).toEqual({
      accepted: {
        categoryId: "Coat",
        silhouette: "A-line",
        description: "A cream coat.\nWide lapels.",
      },
      rejected: [],
    });
  });

  it("rejects a candidate for a field nobody offered", () => {
    expect(validateCandidates({ mood: "Calm" }, fields)).toEqual({
      accepted: {},
      rejected: [{ key: "mood", value: "Calm", reason: "unknown-field" }],
    });
  });

  it("rejects a line break in a line field, but never in a paragraph", () => {
    expect(validateCandidates({ silhouette: "A-line\nempire" }, fields)).toEqual({
      accepted: {},
      rejected: [{ key: "silhouette", value: "A-line\nempire", reason: "wrong-kind" }],
    });
  });

  it("rejects a choice that is not one of the supplied options", () => {
    expect(validateCandidates({ categoryId: "Velvet Gown" }, fields)).toEqual({
      accepted: {},
      rejected: [{ key: "categoryId", value: "Velvet Gown", reason: "not-a-choice" }],
    });
  });

  it("rejects a choice field offered no options", () => {
    const withoutOptions: FieldDef[] = [{ ...fields[0], options: undefined }];

    expect(validateCandidates({ categoryId: "Coat" }, withoutOptions).rejected).toEqual([
      { key: "categoryId", value: "Coat", reason: "not-a-choice" },
    ]);
  });

  it("enforces the length bound for a line at 120 characters", () => {
    const atBound = "s".repeat(120);
    const overBound = "s".repeat(121);

    expect(validateCandidates({ silhouette: atBound }, fields).accepted).toEqual({
      silhouette: atBound,
    });
    expect(validateCandidates({ silhouette: overBound }, fields).rejected).toEqual([
      { key: "silhouette", value: overBound, reason: "too-long" },
    ]);
  });

  it("enforces the length bound for a paragraph at 2000 characters", () => {
    const overBound = "d".repeat(2_001);

    expect(validateCandidates({ description: overBound }, fields).rejected).toEqual([
      { key: "description", value: overBound, reason: "too-long" },
    ]);
  });

  it("rejects an empty value", () => {
    expect(validateCandidates({ silhouette: "   " }, fields).rejected).toEqual([
      { key: "silhouette", value: "   ", reason: "empty" },
    ]);
  });

  it("never rewrites an accepted value", () => {
    const candidates = { description: "  a   cream coat  " };

    expect(validateCandidates(candidates, fields).accepted).toEqual(candidates);
  });

  it("keeps a rejected value's raw emitted text beside its reason", () => {
    expect(validateCandidates({ categoryId: "  VELVET   Gown " }, fields).rejected).toEqual([
      { key: "categoryId", value: "  VELVET   Gown ", reason: "not-a-choice" },
    ]);
  });

  it("does not mutate the candidates it reads", () => {
    const candidates = { silhouette: "A-line\nempire" };

    validateCandidates(candidates, fields);

    expect(candidates).toEqual({ silhouette: "A-line\nempire" });
  });
});
