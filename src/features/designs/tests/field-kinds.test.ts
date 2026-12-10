import { DESIGN_EDITABLE_FIELDS, DESIGN_FIELD_KINDS } from "../index";
import { CREATIVE_DIRECTION_FIELDS } from "../lib/creative-direction-fields";
import { SPECIFICATION_FIELDS } from "../lib/specification-fields";

describe("DESIGN_FIELD_KINDS", () => {
  it("names a kind for every editable field, in the form's own order", () => {
    expect(DESIGN_FIELD_KINDS.map(({ field }) => field)).toEqual([...DESIGN_EDITABLE_FIELDS]);
  });

  it("derives paragraph from the form's multiline flag", () => {
    const kindByField = new Map(DESIGN_FIELD_KINDS.map(({ field, kind }) => [field, kind]));

    for (const definition of [...SPECIFICATION_FIELDS, ...CREATIVE_DIRECTION_FIELDS]) {
      expect(kindByField.get(definition.field)).toBe(definition.multiline ? "paragraph" : "line");
    }
  });

  it("reads the identity fields as line, paragraph, and choices", () => {
    const kindByField = new Map(DESIGN_FIELD_KINDS.map(({ field, kind }) => [field, kind]));

    expect(kindByField.get("name")).toBe("line");
    expect(kindByField.get("description")).toBe("paragraph");
    expect(kindByField.get("categoryId")).toBe("choice");
    expect(kindByField.get("collectionId")).toBe("choice");
  });
});
