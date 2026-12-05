import { and, asc, count, eq, isNull } from "drizzle-orm";
import type { Database } from "@/features/database";
import { categories, collections, declareLiveRead, designs } from "@/features/database";
import { parseName, type NamePolicy } from "@/shared/lib/name-rule";

/** A name is trimmed and must survive trimming; this is the only cap. */
export const TAXONOMY_NAME_MAX_LENGTH = 120;

/** The Category's name policy: the shared rule judges its text with this cap and noun. */
export const CATEGORY_NAME_POLICY: NamePolicy = {
  cap: TAXONOMY_NAME_MAX_LENGTH,
  noun: "category",
};

/**
 * The Collection's name policy: the same taxonomy cap and a collection as the
 * noun its refusals name. The year is a separate rule below.
 */
export const COLLECTION_NAME_POLICY: NamePolicy = {
  cap: TAXONOMY_NAME_MAX_LENGTH,
  noun: "collection",
};

/** A Collection year is a whole calendar year, or absent. */
export const COLLECTION_YEAR_MIN = 1;
export const COLLECTION_YEAR_MAX = 9999;

/** A Category as a picker needs it: enough to show and to select. */
export type Category = {
  id: string;
  name: string;
};

/** A Collection as a picker needs it: a name and its optional year. */
export type Collection = {
  id: string;
  name: string;
  year: number | null;
};

export type CreateCategoryInput = {
  name: string;
};

export type CreateCollectionInput = {
  name: string;
  year?: number | null;
};

export type RenameCategoryInput = {
  name: string;
};

export type RenameCollectionInput = {
  name: string;
  /** Required, so a caller cannot clear the year by omitting it; null means no year. */
  year: number | null;
};

/** The two lists a rename names, and the screen's edit draft carries. */
export type TaxonomyEntryKind = "category" | "collection";

/** The draft an edit sheet reports: the name, plus a Collection's typed year. */
export type RenameEntryDraft = {
  name: string;
  /** The Collection's year as typed; the empty string means no year. */
  year: string;
};

/**
 * The one answer a Category create gives: the row it stored, or the name rule
 * that refused it. It never throws.
 */
export type CreateCategoryResult =
  { kind: "stored"; category: Category } | { kind: "refused"; field: "name"; message: string };

/**
 * The one answer a Collection create gives: the row it stored, or the name or
 * year rule that refused it. It never throws.
 */
export type CreateCollectionResult =
  | { kind: "stored"; collection: Collection }
  | { kind: "refused"; field: "name" | "year"; message: string };

/**
 * The one answer a Category rename gives: the row it stored, the name rule
 * that refused it, or the row it targeted and did not find. It never throws.
 */
export type RenameCategoryResult =
  | { kind: "stored"; category: Category }
  | { kind: "refused"; field: "name"; message: string }
  | { kind: "entry-missing" };

/**
 * The one answer a Collection rename gives: the row it stored, the name or
 * year rule that refused it, or the row it targeted and did not find.
 */
export type RenameCollectionResult =
  | { kind: "stored"; collection: Collection }
  | { kind: "refused"; field: "name" | "year"; message: string }
  | { kind: "entry-missing" };

/**
 * The composed rename's one answer: the entry it stored, the rule that refused
 * the draft, or the row it targeted and did not find.
 */
export type RenameTaxonomyEntryResult =
  | { kind: "stored"; entry: Category | Collection }
  | { kind: "refused"; field: "name" | "year"; message: string }
  | { kind: "entry-missing" };

/**
 * The write the taxonomy route injects: the entry's rename and the Designs
 * search-text rebuild composed in one transaction. The screen reports the
 * draft and the runner performs this; the list folds the one ending into its
 * edit sheet's message or its close.
 */
export type RenameEntry = (
  kind: TaxonomyEntryKind,
  id: string,
  draft: RenameEntryDraft,
) => RenameTaxonomyEntryResult;

/** The one sentence a refused Collection year carries. */
const COLLECTION_YEAR_PROBLEM_MESSAGE = `A collection year must be a whole number between ${COLLECTION_YEAR_MIN} and ${COLLECTION_YEAR_MAX}.`;

/** The one year rule: absent is valid; a present year must be a whole allowed year. */
function yearProblem(year: number | null | undefined): boolean {
  if (year === null || year === undefined) return false;

  return !Number.isInteger(year) || year < COLLECTION_YEAR_MIN || year > COLLECTION_YEAR_MAX;
}

/** The one sentence a live duplicate carries, naming the entry's label. */
function duplicateMessage(label: string): string {
  return `${label} is already in the list.`;
}

/**
 * The year a Collection form names, or null when the Owner left it empty. Only
 * digits are a year: anything else becomes NaN and the year rule refuses it,
 * so a blank field never becomes year 0 and a decimal never rounds.
 */
export function collectionYearFromInput(input: string): number | null {
  const trimmed = input.trim();

  if (trimmed.length === 0) return null;
  if (!/^\d+$/.test(trimmed)) return Number.NaN;

  return Number(trimmed);
}

/**
 * The owner's Categories, alphabetical, without any she has removed. The live
 * hook uses this same builder, so a picker and a direct read never disagree.
 */
function categoriesQuery(database: Database) {
  return database.db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(isNull(categories.deletedAt))
    .orderBy(asc(categories.name));
}

/**
 * The owner's Collections, ordered by name then year — no year before any year
 * — without any she has removed. The id keeps the order stable.
 */
function collectionsQuery(database: Database) {
  return database.db
    .select({ id: collections.id, name: collections.name, year: collections.year })
    .from(collections)
    .where(isNull(collections.deletedAt))
    .orderBy(asc(collections.name), asc(collections.year), asc(collections.id));
}

/** Runs the Category list once. A screen uses the live hook instead. */
export function listCategories(database: Database): Category[] {
  return categoriesQuery(database).all();
}

/** Runs the Collection list once. A screen uses the live hook instead. */
export function listCollections(database: Database): Collection[] {
  return collectionsQuery(database).all();
}

/** The one row shape this live read produces, before the hook adds status. */
export type TaxonomyRows = {
  categories: Category[];
  collections: Collection[];
};

/** The Taxonomy read: both lists, their row shape, and every table they watch. */
export const taxonomyRead = declareLiveRead<TaxonomyRows>({
  tables: [categories, collections],
  read: (database) => ({
    categories: categoriesQuery(database).all(),
    collections: collectionsQuery(database).all(),
  }),
  empty: { categories: [], collections: [] },
});

/** A live Category with how many Designs use it. */
export type CategoryWithUsage = {
  id: string;
  name: string;
  usage: number;
};

/** A live Collection with its optional year and how many Designs use it. */
export type CollectionWithUsage = {
  id: string;
  name: string;
  year: number | null;
  usage: number;
};

/** The management read's row shape: both live lists, each with its usage. */
export type TaxonomyManagement = {
  categories: CategoryWithUsage[];
  collections: CollectionWithUsage[];
};

/**
 * The Categories the management screen lists: live rows only, alphabetical,
 * each counting the Designs that chose it in any Status while not in Trash. A
 * removed Category is not a row; the Designs that still reference it keep the
 * name through `readTaxonomyNames`.
 */
function categoriesWithUsageQuery(database: Database) {
  return database.db
    .select({ id: categories.id, name: categories.name, usage: count(designs.id) })
    .from(categories)
    .leftJoin(designs, and(eq(designs.categoryId, categories.id), isNull(designs.deletedAt)))
    .where(isNull(categories.deletedAt))
    .groupBy(categories.id)
    .orderBy(asc(categories.name));
}

/**
 * The management screen's Collections, ordered like the picker's: name, then
 * year with no year first, then id.
 */
function collectionsWithUsageQuery(database: Database) {
  return database.db
    .select({
      id: collections.id,
      name: collections.name,
      year: collections.year,
      usage: count(designs.id),
    })
    .from(collections)
    .leftJoin(designs, and(eq(designs.collectionId, collections.id), isNull(designs.deletedAt)))
    .where(isNull(collections.deletedAt))
    .groupBy(collections.id)
    .orderBy(asc(collections.name), asc(collections.year), asc(collections.id));
}

/** Runs the management read once. A screen uses the live hook instead. */
export function readTaxonomyManagement(database: Database): TaxonomyManagement {
  return {
    categories: categoriesWithUsageQuery(database).all(),
    collections: collectionsWithUsageQuery(database).all(),
  };
}

/**
 * The Taxonomy management read: both live lists with their counts. It watches
 * `designs` as well as the two lists, because creating, trashing, restoring, or
 * reclassifying a Design moves a count.
 */
export const taxonomyManagementRead = declareLiveRead<TaxonomyManagement>({
  tables: [categories, collections, designs],
  read: readTaxonomyManagement,
  empty: { categories: [], collections: [] },
});

/**
 * The names a stored Category or Collection id resolves to, **including
 * soft-deleted rows**. A delete removes an entry from the pickers but not from
 * the designs that chose it (#7), so a reader resolving an old id must not use
 * `categoriesQuery` or `collectionsQuery`.
 */
export type TaxonomyNames = {
  categories: ReadonlyMap<string, string>;
  collections: ReadonlyMap<string, Collection>;
};

/** Reads every Category and Collection name once, deleted entries included. */
export function readTaxonomyNames(database: Database): TaxonomyNames {
  const categoryRows = database.db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .all();
  const collectionRows = database.db
    .select({ id: collections.id, name: collections.name, year: collections.year })
    .from(collections)
    .all();

  return {
    categories: new Map(categoryRows.map((row) => [row.id, row.name])),
    collections: new Map(collectionRows.map((row) => [row.id, row])),
  };
}

/** The one label rule: a name, plus a Collection's optional year in parentheses. */
export function taxonomyLabel(entry: { name: string; year?: number | null }): string {
  return entry.year === null || entry.year === undefined
    ? entry.name
    : `${entry.name} (${entry.year})`;
}

/** What removing one entry answered: done, or no row on that id. */
export type RemovalResult = { kind: "removed" } | { kind: "entry-missing" };

/**
 * Removes one Category: it sets the row's deleted time and nothing else. The
 * picker reads stop offering it, while a Design that already chose it keeps its
 * foreign key and keeps resolving the name. A row that is not there answers
 * `entry-missing`.
 */
export function deleteCategory(
  database: Database,
  categoryId: string,
  now: number = Date.now(),
): RemovalResult {
  const category = database.db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, categoryId))
    .get();

  if (!category) return { kind: "entry-missing" };

  database.db.update(categories).set({ deletedAt: now }).where(eq(categories.id, categoryId)).run();

  return { kind: "removed" };
}

/**
 * Removes one Collection: the same soft delete as a Category, and the same
 * answer. A Design that already chose it keeps rendering its label.
 */
export function deleteCollection(
  database: Database,
  collectionId: string,
  now: number = Date.now(),
): RemovalResult {
  const collection = database.db
    .select({ id: collections.id })
    .from(collections)
    .where(eq(collections.id, collectionId))
    .get();

  if (!collection) return { kind: "entry-missing" };

  database.db
    .update(collections)
    .set({ deletedAt: now })
    .where(eq(collections.id, collectionId))
    .run();

  return { kind: "removed" };
}

/**
 * Renames one Category in place under create's name rule and answers what it
 * did: the row it stored, the rule that refused the name, or `entry-missing`
 * for an unknown or removed target. Every other row, live or removed, refuses
 * the name because a rename cannot restore a removed entry: the target keeps
 * its id, and two rows can never share one name. An unchanged save stores the
 * same row and still answers it. A refusal writes nothing.
 */
export function renameCategory(
  database: Database,
  categoryId: string,
  input: RenameCategoryInput,
): RenameCategoryResult {
  const current = database.db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.id, categoryId), isNull(categories.deletedAt)))
    .get();

  if (!current) return { kind: "entry-missing" };

  const parsed = parseName(input.name, CATEGORY_NAME_POLICY);

  if (parsed.kind === "refused") {
    return { kind: "refused", field: "name", message: parsed.message };
  }

  const name = parsed.name;

  const rows = database.db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.name, name))
    .all();

  if (rows.some((row) => row.id !== categoryId)) {
    return { kind: "refused", field: "name", message: duplicateMessage(taxonomyLabel({ name })) };
  }

  database.db.update(categories).set({ name }).where(eq(categories.id, categoryId)).run();

  return { kind: "stored", category: { id: categoryId, name } };
}

/**
 * Renames one Collection in place under create's name and year rules and
 * answers what it did: the row it stored, the name or year rule that refused
 * it, or `entry-missing` for an unknown or removed target. The year is part of
 * the rename, not a patch: `null` means no year, and a year-only change
 * renames the same entry. An unchanged save stores the same row. Every other
 * row, live or removed, refuses the key because a rename cannot restore a
 * removed entry. A refusal writes nothing.
 */
export function renameCollection(
  database: Database,
  collectionId: string,
  input: RenameCollectionInput,
): RenameCollectionResult {
  const current = database.db
    .select({ id: collections.id })
    .from(collections)
    .where(and(eq(collections.id, collectionId), isNull(collections.deletedAt)))
    .get();

  if (!current) return { kind: "entry-missing" };

  const parsed = parseName(input.name, COLLECTION_NAME_POLICY);

  if (parsed.kind === "refused") {
    return { kind: "refused", field: "name", message: parsed.message };
  }

  const name = parsed.name;

  if (yearProblem(input.year)) {
    return { kind: "refused", field: "year", message: COLLECTION_YEAR_PROBLEM_MESSAGE };
  }

  const year = input.year ?? null;
  const rows = database.db
    .select({ id: collections.id })
    .from(collections)
    .where(
      and(
        eq(collections.name, name),
        year === null ? isNull(collections.year) : eq(collections.year, year),
      ),
    )
    .all();

  if (rows.some((row) => row.id !== collectionId)) {
    return {
      kind: "refused",
      field: "name",
      message: duplicateMessage(taxonomyLabel({ name, year })),
    };
  }

  database.db.update(collections).set({ name, year }).where(eq(collections.id, collectionId)).run();

  return { kind: "stored", collection: { id: collectionId, name, year } };
}

/**
 * Renames one taxonomy entry and rebuilds every Design that names it, in one
 * transaction: the entry's row first, then the search text of each Design —
 * never the other way around, because the rebuild reads the entry's new name.
 * The rebuild is injected as `rebuildSearchText` because Taxonomy cannot import
 * Designs; a refusal or a missing or removed target returns that ending before
 * it runs and writes nothing, and a rebuild that throws rolls the rename back
 * with it.
 */
export function renameTaxonomyEntry(
  database: Database,
  kind: TaxonomyEntryKind,
  id: string,
  draft: RenameEntryDraft,
  rebuildSearchText: (database: Database, kind: TaxonomyEntryKind, entryId: string) => void,
): RenameTaxonomyEntryResult {
  return database.transaction((tx) => {
    if (kind === "category") {
      const renamed = renameCategory(tx, id, { name: draft.name });

      if (renamed.kind !== "stored") return renamed;

      rebuildSearchText(tx, kind, id);

      return { kind: "stored", entry: renamed.category };
    }

    const renamed = renameCollection(tx, id, {
      name: draft.name,
      year: collectionYearFromInput(draft.year),
    });

    if (renamed.kind !== "stored") return renamed;

    rebuildSearchText(tx, kind, id);

    return { kind: "stored", entry: renamed.collection };
  });
}

/**
 * Writes one Category and answers what it did: the row it stored, or the name
 * rule that refused it — with no row written. Inline creation is the same call
 * as any other, so the form never waits on a reload. A live name is refused,
 * because two live Categories never share one; a name only a removed Category
 * holds restores that row, so the catalog never keeps two invisible duplicates
 * and an old Design keeps the same id.
 */
export function createCategory(
  database: Database,
  input: CreateCategoryInput,
  now: number = Date.now(),
): CreateCategoryResult {
  const parsed = parseName(input.name, CATEGORY_NAME_POLICY);

  if (parsed.kind === "refused") {
    return { kind: "refused", field: "name", message: parsed.message };
  }

  const name = parsed.name;

  const rows = database.db
    .select({ id: categories.id, deletedAt: categories.deletedAt })
    .from(categories)
    .where(eq(categories.name, name))
    .all();

  if (rows.some((row) => row.deletedAt === null)) {
    return { kind: "refused", field: "name", message: duplicateMessage(taxonomyLabel({ name })) };
  }

  const removed = rows[0];

  if (removed) {
    database.db
      .update(categories)
      .set({ deletedAt: null })
      .where(eq(categories.id, removed.id))
      .run();

    return { kind: "stored", category: { id: removed.id, name } };
  }

  const category: Category = { id: database.newId(), name };

  database.db
    .insert(categories)
    .values({ ...category, createdAt: now })
    .run();

  return { kind: "stored", category };
}

/**
 * Writes one Collection and answers what it did: the row it stored, or the
 * name or year rule that refused it — with no row written. A Collection is
 * identified by its name and its year, so the same name may be added again
 * under a different year; a pair that is already live is refused. The year is
 * optional; when present it must be a real four-digit year. A removed
 * Collection restores only when its name and year both return, and it keeps
 * the year it stored.
 */
export function createCollection(
  database: Database,
  input: CreateCollectionInput,
  now: number = Date.now(),
): CreateCollectionResult {
  const parsed = parseName(input.name, COLLECTION_NAME_POLICY);

  if (parsed.kind === "refused") {
    return { kind: "refused", field: "name", message: parsed.message };
  }

  const name = parsed.name;

  // The year is validated even when a removed row is restored: an invalid input
  // is refused the same way whether the row is new or coming back.
  if (yearProblem(input.year)) {
    return { kind: "refused", field: "year", message: COLLECTION_YEAR_PROBLEM_MESSAGE };
  }

  const year = input.year ?? null;
  const rows = database.db
    .select({
      id: collections.id,
      name: collections.name,
      year: collections.year,
      deletedAt: collections.deletedAt,
    })
    .from(collections)
    .where(
      and(
        eq(collections.name, name),
        year === null ? isNull(collections.year) : eq(collections.year, year),
      ),
    )
    .all();

  if (rows.some((row) => row.deletedAt === null)) {
    return {
      kind: "refused",
      field: "name",
      message: duplicateMessage(taxonomyLabel({ name, year })),
    };
  }

  const removed = rows[0];

  if (removed) {
    database.db
      .update(collections)
      .set({ deletedAt: null })
      .where(eq(collections.id, removed.id))
      .run();

    return {
      kind: "stored",
      collection: { id: removed.id, name: removed.name, year: removed.year },
    };
  }

  const collection: Collection = { id: database.newId(), name, year };

  database.db
    .insert(collections)
    .values({ ...collection, createdAt: now })
    .run();

  return { kind: "stored", collection };
}
