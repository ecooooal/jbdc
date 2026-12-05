import { parseName } from "@/shared/lib/name-rule";
import {
  DESIGN_EDITABLE_FIELDS,
  DESIGN_TEXT_FIELDS,
  type DesignDrafts,
  type DesignEditableField,
} from "./fields";
import { DESIGN_NAME_POLICY } from "./limits";
import { normalizeOptionalText } from "./optional-text";
import type {
  DesignFields,
  DesignPatch,
  MaterialUse,
  MaterialUsesPair,
  UpdateMaterialUseInput,
} from "./records";

/** What one field was before an edit and what it became. Null means empty. */
export type DesignFieldChange = {
  from: string | null;
  to: string | null;
};

/** The Material uses one edit added, removed, or corrected, as whole uses. */
export type MaterialUsesChange = {
  added?: MaterialUse[];
  removed?: MaterialUse[];
  changed?: { from: MaterialUse; to: MaterialUse }[];
};

/**
 * What one edit changed: the fields whose values differ, each with its old and
 * new value, and the Material uses it added, removed, or corrected. Null when
 * nothing differs.
 */
export type DesignChange = {
  fields: Partial<Record<DesignEditableField, DesignFieldChange>>;
  materials?: MaterialUsesChange;
};

/** The fields whose values differ, each as the pair History stores. */
function changedFields(
  before: DesignFields,
  after: DesignFields,
): Partial<Record<DesignEditableField, DesignFieldChange>> {
  const fields: Partial<Record<DesignEditableField, DesignFieldChange>> = {};

  for (const field of DESIGN_EDITABLE_FIELDS) {
    if (before[field] !== after[field]) {
      fields[field] = { from: before[field], to: after[field] };
    }
  }

  return fields;
}

/**
 * The Material uses one edit added, removed, or corrected, as whole uses. A use
 * is identified by its id and compared on Material, colour, and role, so its
 * order in the read, its resolved name, and its timestamps are not a change.
 */
function changedMaterialUses(materialUses: MaterialUsesPair): MaterialUsesChange | null {
  const beforeById = new Map(materialUses.before.map((use) => [use.id, use]));
  const afterById = new Map(materialUses.after.map((use) => [use.id, use]));
  const added: MaterialUse[] = [];
  const removed: MaterialUse[] = [];
  const changed: { from: MaterialUse; to: MaterialUse }[] = [];

  for (const use of materialUses.after) {
    const previous = beforeById.get(use.id);

    if (!previous) {
      added.push(use);
      continue;
    }

    if (
      previous.materialId !== use.materialId ||
      previous.colour !== use.colour ||
      previous.role !== use.role
    ) {
      changed.push({ from: previous, to: use });
    }
  }

  for (const use of materialUses.before) {
    if (!afterById.has(use.id)) removed.push(use);
  }

  if (added.length + removed.length + changed.length === 0) return null;

  return {
    ...(added.length > 0 && { added }),
    ...(removed.length > 0 && { removed }),
    ...(changed.length > 0 && { changed }),
  };
}

/**
 * The one comparison of an edit. The flush asks it which drafts the store would
 * see as changed, the write asks it whether it needs a statement, and History
 * asks it for the diff it stores. Null means the edit changed nothing.
 */
export function designChange(
  before: DesignFields,
  after: DesignFields,
  materialUses: MaterialUsesPair,
): DesignChange | null {
  const fields = changedFields(before, after);
  const materials = changedMaterialUses(materialUses);

  if (Object.keys(fields).length === 0 && materials === null) return null;

  return { fields, ...(materials && { materials }) };
}

/**
 * The row an optional-text patch would store. An absent field keeps its current
 * value; an explicit null clears one. Shared by the write and the flush.
 */
export function fieldsAfterPatch(current: DesignFields, patch: DesignPatch): DesignFields {
  const next: DesignFields = {
    ...current,
    name: patch.name === undefined ? current.name : patch.name.trim(),
  };

  for (const field of DESIGN_TEXT_FIELDS) {
    if (field === "name") continue;
    if (patch[field] !== undefined) next[field] = normalizeOptionalText(patch[field]);
  }

  if (patch.categoryId !== undefined) next.categoryId = patch.categoryId;
  if (patch.collectionId !== undefined) next.collectionId = patch.collectionId;

  return next;
}

/**
 * The drafts the row has not seen yet, as the patch a flush writes. It builds
 * the row the drafts would store through the same normalization the write uses,
 * then returns only the fields that differ. An invalid name is left out, so
 * closing the screen cannot commit a blank one. Null means no write.
 */
export function unwrittenDesignFields(
  stored: DesignFields,
  draft: DesignDrafts,
): DesignPatch | null {
  const fields: DesignPatch = {};

  for (const field of DESIGN_TEXT_FIELDS) {
    const value = draft[field];

    if (field === "name") {
      const parsed = parseName(value, DESIGN_NAME_POLICY);

      if (parsed.kind === "named") fields.name = parsed.name;
      continue;
    }

    fields[field] = value;
  }

  const change = designChange(stored, fieldsAfterPatch(stored, fields), {
    before: [],
    after: [],
  });

  if (!change) return null;

  return Object.fromEntries(
    Object.entries(change.fields).map(([field, { to }]) => [field, to]),
  ) as DesignPatch;
}

/** The fields one open Material use editor holds, beside the use it stored. */
export type MaterialUseDraft = {
  stored: MaterialUse;
  materialId: string;
  colour: string;
  role: MaterialUse["role"];
};

/**
 * The Material use fields the editor holds but the row has not seen. Material
 * and role write on choice, so this is usually only a typed colour; a blank
 * colour is not a change, because a use always needs one. Null means no write.
 */
export function unwrittenMaterialUseFields(
  editor: MaterialUseDraft | null,
): UpdateMaterialUseInput | null {
  if (!editor) return null;

  const patch: UpdateMaterialUseInput = {};

  if (editor.materialId !== editor.stored.materialId) patch.materialId = editor.materialId;

  const colour = editor.colour.trim();

  if (colour.length > 0 && colour !== editor.stored.colour) patch.colour = editor.colour;
  if (editor.role !== editor.stored.role) patch.role = editor.role;

  return Object.keys(patch).length === 0 ? null : patch;
}
