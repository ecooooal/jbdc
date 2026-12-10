import {
  DESIGN_EDITABLE_FIELDS,
  DESIGN_FIELD_KINDS,
  DESIGN_IDENTITY_FIELDS,
  designFieldLabel,
  type DesignEditableField,
  type DesignFieldKind,
} from "@/features/designs";
import type { FieldDef } from "@/features/extraction";
import { initialLlmFields } from "./benchmark";

/**
 * The field-list assembly. The pipeline is the one package that knows the
 * Design form, so it assembles the FieldDefs the extraction passes are
 * offered from the designs package's own exports — its editable field keys
 * and order, its labels, its per-field kind metadata, and its Identity
 * grouping — plus the taxonomy's live names. The extraction package stays
 * generic and learns nothing of the form.
 */

/** The taxonomy's live names, as a caller read them: Category names and Collection names. */
export type TaxonomyLiveNames = {
  categories: readonly string[];
  collections: readonly string[];
};

/** The rule that owns each rule-owned choice field. */
const RULE_BY_CHOICE_FIELD: Partial<Record<DesignEditableField, string>> = {
  categoryId: "category",
  collectionId: "collection",
};

/**
 * The initial field list. Category and Collection are rule-owned choices
 * over the live taxonomy names. The model's share is the initial cut —
 * the first short Specification fields `initialLlmFields` assembles, in
 * the form's order. Every other editable field is left out of the list
 * until the measured budget admits it: the response to a budget shortfall
 * is always fewer fields, never a longer budget.
 */
export function assembleFieldList(taxonomy: TaxonomyLiveNames): FieldDef[] {
  const kindByField = new Map<DesignEditableField, DesignFieldKind>(
    DESIGN_FIELD_KINDS.map(({ field, kind }) => [field, kind]),
  );
  const llmByKey = new Map(initialLlmFields().map((field) => [field.key, field]));
  const ruleChoiceFields = new Set<DesignEditableField>(
    DESIGN_IDENTITY_FIELDS.filter((field) => kindByField.get(field) === "choice"),
  );

  return DESIGN_EDITABLE_FIELDS.filter(
    (field) => llmByKey.has(field) || ruleChoiceFields.has(field),
  ).map((key) => {
    const label = designFieldLabel(key);
    const kind = kindByField.get(key) ?? "line";
    const llm = llmByKey.get(key);

    if (llm) {
      return { key, label, kind, authority: "llm", hint: llm.hint };
    }

    const options =
      key === "categoryId"
        ? [...taxonomy.categories]
        : key === "collectionId"
          ? [...taxonomy.collections]
          : [];

    return {
      key,
      label,
      kind,
      options,
      authority: "rule",
      rule: RULE_BY_CHOICE_FIELD[key],
      hint: label,
    };
  });
}
