import { taxonomyLabel, type Collection } from "@/features/taxonomy";

/** One picker row: a Category or Collection's id and its final label. */
export type TaxonomyChoice = {
  id: string;
  /** The final label; a removed entry carries the marker with its name. */
  name: string;
  /** True for the current value only, when its row has left the picker. */
  removed: boolean;
};

/** One Taxonomy list as the row reads it: the chosen entry and the picker's rows. */
export type TaxonomySelection = {
  /** The current entry, marked when removed; null when nothing is chosen. */
  value: TaxonomyChoice | null;
  /** The live list, plus the current removed entry as the chosen row. */
  items: TaxonomyChoice[];
};

/** One labelled part of the taxonomy sentence: the label and its removal. */
export type TaxonomyPart = {
  label: string;
  /** True when the part's row left the picker. */
  removed: boolean;
};

/** The identity row's one sentence: the pair of parts, or the empty line. */
export type TaxonomySentence = {
  /** The two labelled parts the row inks, or null when neither is chosen. */
  parts: [TaxonomyPart, TaxonomyPart] | null;
  /** The one line a screen reader reads, drawn from the same parts. */
  text: string;
};

/** Both Taxonomy selections and the one sentence the row shows. */
export type TaxonomyPair = {
  category: TaxonomySelection;
  collection: TaxonomySelection;
  sentence: TaxonomySentence;
};

/** What the selector reads: the draft's ids, the Design read's names, and the picker. */
export type TaxonomySelectionInput = {
  /** The visit's draft ids: the pair the row is showing. */
  ids: { categoryId: string | null; collectionId: string | null };
  /** The names the Design read resolved, deleted rows included. */
  names: ReadonlyMap<string, string>;
  /** The picker's live Categories, as the Taxonomy read last answered. */
  categories: readonly { id: string; name: string }[];
  /** The picker's live Collections; each row's label is built here. */
  collections: readonly Collection[];
  /** True once the Taxonomy read has answered; before that, absence proves nothing. */
  pickerReady: boolean;
};

/** The one suffix a removed value wears: `Dress (removed)`. */
const REMOVED_MARKER = "(removed)";

/** The row's fallbacks: a field's absence and the pair's. */
const NO_CATEGORY = "No category";
const NO_COLLECTION = "No collection";
const NO_TAXONOMY = "No category or collection";

/** The one separator between the sentence's two labels. */
export const TAXONOMY_SEPARATOR = " · ";

/**
 * Resolves one Taxonomy list through both reads. A stored name always shows;
 * the picker's live row supplies the label only when the name read has none.
 * Removal is concluded only when the picker is ready, the id is absent from
 * its list, and the name read resolved a name: absence while the picker is not
 * ready is not evidence, and absence with no name has no label to show. The
 * current removed entry is the one removed row offered, so the row stays
 * truthful without becoming a removed-entry browser.
 */
function selectOne(
  id: string | null,
  names: ReadonlyMap<string, string>,
  live: readonly { id: string; name: string }[],
  pickerReady: boolean,
): TaxonomySelection {
  const items: TaxonomyChoice[] = live.map((entry) => ({ ...entry, removed: false }));

  if (id === null) return { value: null, items };

  const name = names.get(id);
  const current = pickerReady ? items.find((item) => item.id === id) : undefined;

  if (current) return { value: { ...current, name: name ?? current.name }, items };

  // No live row to take a label from: the stored name shows with no marker and
  // no removed row joins the list. Absence proves nothing until the picker is
  // ready, and with no name there is no label to offer.
  if (!pickerReady || !name) {
    return { value: name ? { id, name, removed: false } : null, items };
  }

  const removed = { id, name: `${name} ${REMOVED_MARKER}`, removed: true };

  return { value: removed, items: [...items, removed] };
}

/**
 * The identity row's pair of labelled parts: the Category and the Collection,
 * each its chosen name or the field's fallback. Null when neither is chosen,
 * so the row reads its empty sentence instead.
 */
export function taxonomyParts(
  category: TaxonomySelection,
  collection: TaxonomySelection,
): [TaxonomyPart, TaxonomyPart] | null {
  if (!category.value && !collection.value) return null;

  return [
    {
      label: category.value?.name ?? NO_CATEGORY,
      removed: category.value?.removed ?? false,
    },
    {
      label: collection.value?.name ?? NO_COLLECTION,
      removed: collection.value?.removed ?? false,
    },
  ];
}

/** The identity row's one sentence: the pair's labels, or their absence. */
export function taxonomySummary(
  category: TaxonomySelection,
  collection: TaxonomySelection,
): string {
  const parts = taxonomyParts(category, collection);

  if (!parts) return NO_TAXONOMY;

  return `${parts[0].label}${TAXONOMY_SEPARATOR}${parts[1].label}`;
}

/**
 * The one call that resolves Edit's Category and Collection pair and its
 * sentence. The name read is trusted over the picker for a stored value, the
 * picker's readiness decides whether an absent row is a removal, and the
 * Collection list arrives raw so its year is applied here for the rows and the
 * sentence alike.
 */
export function taxonomySelection({
  ids,
  names,
  categories,
  collections,
  pickerReady,
}: TaxonomySelectionInput): TaxonomyPair {
  const category = selectOne(ids.categoryId, names, categories, pickerReady);
  const collection = selectOne(
    ids.collectionId,
    names,
    collections.map((entry) => ({ id: entry.id, name: taxonomyLabel(entry) })),
    pickerReady,
  );

  return {
    category,
    collection,
    sentence: {
      parts: taxonomyParts(category, collection),
      text: taxonomySummary(category, collection),
    },
  };
}
