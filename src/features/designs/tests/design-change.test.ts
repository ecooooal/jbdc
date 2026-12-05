import type { DesignFields, MaterialUse } from "../lib/records";
import type { DesignDrafts, DesignTextEditableField } from "../lib/fields";
import { DESIGN_TEXT_FIELDS } from "../lib/fields";
import {
  designChange,
  fieldsAfterPatch,
  unwrittenDesignFields,
  unwrittenMaterialUseFields,
} from "../lib/design-change";

const BEFORE: DesignFields = {
  name: "Silk slip dress",
  description: "Bias cut",
  categoryId: null,
  collectionId: null,
  silhouette: null,
  neckline: null,
  sleeveType: null,
  garmentDetails: null,
  sizeRange: null,
  measurements: null,
  constructionNotes: null,
  concept: null,
  mood: null,
  inspiration: null,
  intendedFeeling: null,
  audience: null,
  styling: null,
  palette: null,
};

const WOOL_USE: MaterialUse = {
  id: "use-wool",
  designId: "design-silk-slip",
  materialId: "material-wool",
  materialName: "Wool",
  colour: "Charcoal",
  role: "main",
  createdAt: 10,
};

const SILK_USE: MaterialUse = {
  ...WOOL_USE,
  id: "use-silk",
  materialId: "material-silk",
  materialName: "Silk crêpe",
  colour: "Ivory",
  role: "secondary",
  createdAt: 20,
};

function draftsOf(fields: DesignFields): DesignDrafts {
  const text = Object.fromEntries(
    DESIGN_TEXT_FIELDS.map((field) => [field, fields[field] ?? ""]),
  ) as Record<DesignTextEditableField, string>;

  return { ...text, categoryId: fields.categoryId, collectionId: fields.collectionId };
}

describe("the design change", () => {
  test("two identical states answer null", () => {
    expect(
      designChange(BEFORE, { ...BEFORE }, { before: [WOOL_USE], after: [{ ...WOOL_USE }] }),
    ).toBeNull();
  });

  test("a changed field carries its old and new value", () => {
    expect(
      designChange(BEFORE, { ...BEFORE, name: "Wool coat" }, { before: [], after: [] }),
    ).toEqual({
      fields: { name: { from: "Silk slip dress", to: "Wool coat" } },
    });
  });

  test("a cleared field records null as its new value", () => {
    expect(
      designChange(BEFORE, { ...BEFORE, description: null }, { before: [], after: [] }),
    ).toEqual({
      fields: { description: { from: "Bias cut", to: null } },
    });
  });

  test("an added use is named", () => {
    expect(designChange(BEFORE, BEFORE, { before: [], after: [WOOL_USE] })).toEqual({
      fields: {},
      materials: { added: [WOOL_USE] },
    });
  });

  test("a removed use is named", () => {
    expect(designChange(BEFORE, BEFORE, { before: [WOOL_USE], after: [] })).toEqual({
      fields: {},
      materials: { removed: [WOOL_USE] },
    });
  });

  test("a corrected use carries what it was and what it became", () => {
    const blackWool: MaterialUse = { ...WOOL_USE, colour: "Black", role: "secondary" };

    expect(designChange(BEFORE, BEFORE, { before: [WOOL_USE], after: [blackWool] })).toEqual({
      fields: {},
      materials: { changed: [{ from: WOOL_USE, to: blackWool }] },
    });
  });

  test("order, resolved names, and timestamps do not make a use change", () => {
    const renamedWool: MaterialUse = {
      ...WOOL_USE,
      materialName: "Lambswool",
      createdAt: 999,
    };
    const laterSilk: MaterialUse = {
      ...SILK_USE,
      materialName: "Silk",
      createdAt: 1,
    };

    expect(
      designChange(BEFORE, BEFORE, {
        before: [WOOL_USE, SILK_USE],
        after: [laterSilk, renamedWool],
      }),
    ).toBeNull();
  });
});

describe("the fields after a patch", () => {
  test("an absent field is left alone, and an explicit null clears one", () => {
    expect(fieldsAfterPatch(BEFORE, { description: null })).toMatchObject({
      name: "Silk slip dress",
      description: null,
      silhouette: null,
    });
    expect(fieldsAfterPatch({ ...BEFORE, silhouette: "Relaxed A-line" }, {})).toMatchObject({
      silhouette: "Relaxed A-line",
    });
  });

  test("an optional text value is trimmed as it is applied", () => {
    expect(
      fieldsAfterPatch(BEFORE, { description: "  Heavy twill  ", name: "  Wool coat  " }),
    ).toMatchObject({ name: "Wool coat", description: "Heavy twill" });
  });
});

describe("the unwritten design fields", () => {
  test("a trailing-space draft is no change", () => {
    expect(
      unwrittenDesignFields(BEFORE, { ...draftsOf(BEFORE), description: "Bias cut  " }),
    ).toBeNull();
  });

  test("a whitespace-only optional field writes nothing", () => {
    const empty = { ...BEFORE, description: null };

    expect(unwrittenDesignFields(empty, { ...draftsOf(empty), description: "   " })).toBeNull();
  });

  test("a cleared text draft still declares a write", () => {
    expect(unwrittenDesignFields(BEFORE, draftsOf({ ...BEFORE, description: "" }))).toEqual({
      description: null,
    });
  });

  test("an invalid name draft writes no name", () => {
    expect(unwrittenDesignFields(BEFORE, { ...draftsOf(BEFORE), name: "   " })).toBeNull();
  });

  test("the differing fields come back normalized", () => {
    expect(
      unwrittenDesignFields(BEFORE, {
        ...draftsOf(BEFORE),
        name: "  Wool coat  ",
        description: " Heavy twill ",
      }),
    ).toEqual({ name: "Wool coat", description: "Heavy twill" });
  });

  test("a valid description is written beside an invalid name draft", () => {
    expect(
      unwrittenDesignFields(BEFORE, {
        ...draftsOf(BEFORE),
        name: "   ",
        description: "Heavy twill",
      }),
    ).toEqual({ description: "Heavy twill" });
  });
});

describe("the unwritten Material use fields", () => {
  test("a blank colour writes no colour", () => {
    expect(
      unwrittenMaterialUseFields({
        stored: WOOL_USE,
        materialId: WOOL_USE.materialId,
        colour: "   ",
        role: WOOL_USE.role,
      }),
    ).toBeNull();
  });

  test("a changed Material, colour, and role are the patch", () => {
    expect(
      unwrittenMaterialUseFields({
        stored: WOOL_USE,
        materialId: SILK_USE.materialId,
        colour: " Black ",
        role: "other",
      }),
    ).toEqual({ materialId: SILK_USE.materialId, colour: " Black ", role: "other" });
  });
});
