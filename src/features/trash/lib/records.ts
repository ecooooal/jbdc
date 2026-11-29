import { and, desc, eq, isNotNull } from "drizzle-orm";
import {
  categories,
  collections,
  declareLiveRead,
  designEvents,
  designMaterials,
  designs,
  images,
  type Database,
  type DatabaseHandle,
  type LiveReadDeclaration,
} from "@/features/database";
import { getDesign, type Design } from "@/features/designs";
import { releaseIfUnreferenced, type ImageFile, type ImageStore } from "@/features/images";
import { readTaxonomyNames, taxonomyLabel } from "@/features/taxonomy";

/**
 * Moves one Design to Trash: it sets the row's deleted time and nothing else.
 * The Design keeps its History, its Images, and its Material uses, writes no
 * Event, and leaves `updatedAt` where it was, so removing one costs the Owner
 * nothing to undo. A row that is unknown or already in Trash is gone as far as
 * this write is concerned, so it answers null.
 */
export function trashDesign(
  database: Database,
  designId: string,
  now: number = Date.now(),
): Design | null {
  const design = getDesign(database, designId);

  if (!design) return null;

  database.db.update(designs).set({ deletedAt: now }).where(eq(designs.id, designId)).run();

  return { ...design, deletedAt: now };
}

/** What one restore answered: the Design it stored, or a row it could not find. */
export type RestoreDesignResult = { kind: "stored"; design: Design } | { kind: "design-missing" };

/**
 * Returns one Design from Trash: it clears the deleted time and moves the
 * updated time, so the Design returns to the top of the Library. It writes no
 * Event and touches nothing else, so the Design keeps its History and images.
 * A row that is unknown or not in Trash is not a restore, so it answers
 * `design-missing`.
 */
export function restoreDesign(
  database: Database,
  designId: string,
  now: number = Date.now(),
): RestoreDesignResult {
  const trashed = database.db
    .select({ id: designs.id })
    .from(designs)
    .where(and(eq(designs.id, designId), isNotNull(designs.deletedAt)))
    .get();

  if (!trashed) return { kind: "design-missing" };

  database.db
    .update(designs)
    .set({ deletedAt: null, updatedAt: now })
    .where(eq(designs.id, designId))
    .run();

  const design = getDesign(database, designId);

  if (!design) return { kind: "design-missing" };

  return { kind: "stored", design };
}

/** One removed Design as the Trash screen reads it: its name and taxonomy. */
export type TrashedDesign = {
  id: string;
  name: string;
  category: string | null;
  collection: string | null;
  deletedAt: number;
};

/**
 * The Trash read: every removed Design, newest removal first, with the name it
 * was given and the Category and Collection labels it chose. Names resolve
 * through the Taxonomy name read, so a Design whose Category or Collection was
 * removed after it keeps rendering that name.
 */
export function listTrashedDesigns(database: Database): TrashedDesign[] {
  const rows = database.db
    .select({
      id: designs.id,
      name: designs.name,
      categoryId: designs.categoryId,
      collectionId: designs.collectionId,
      deletedAt: designs.deletedAt,
    })
    .from(designs)
    .where(isNotNull(designs.deletedAt))
    .orderBy(desc(designs.deletedAt))
    .all();
  const names = readTaxonomyNames(database.db);

  return rows.flatMap((row) => {
    if (row.deletedAt === null) return [];

    const collection = row.collectionId ? names.collections.get(row.collectionId) : undefined;

    return [
      {
        id: row.id,
        name: row.name,
        category: row.categoryId ? (names.categories.get(row.categoryId) ?? null) : null,
        collection: collection ? taxonomyLabel(collection) : null,
        deletedAt: row.deletedAt,
      },
    ];
  });
}

/** The one row shape the Trash read produces. */
export type TrashRows = {
  designs: TrashedDesign[];
};

/**
 * The Trash read as a live read. It watches `designs` because a removal, a
 * restore, or a purge changes the rows, and `categories` and `collections`
 * because either name it resolves can be removed after the Design was trashed
 * (ADR-0005).
 */
export const trashedDesignsRead: LiveReadDeclaration<TrashRows> = declareLiveRead<TrashRows>({
  tables: [designs, categories, collections],
  read: (database) => ({ designs: listTrashedDesigns(database) }),
  empty: { designs: [] },
});

/** What permanently deleting one Design answered. */
export type PurgeResult = { kind: "purged" } | { kind: "design-missing" } | { kind: "not-trashed" };

/** The distinct stored files one Design's Images hold, read before the purge. */
function filesOf(db: DatabaseHandle, designId: string): ImageFile[] {
  const rows = db
    .select({ contentHash: images.contentHash, extension: images.extension })
    .from(images)
    .where(eq(images.designId, designId))
    .all();
  const unique = new Map<string, ImageFile>();

  for (const row of rows) unique.set(`${row.contentHash}.${row.extension}`, row);

  return [...unique.values()];
}

/**
 * Permanently deletes one trashed Design. In one transaction it removes the
 * Design's Material uses, its Events, its Images (and their notes, by cascade),
 * then the Design row itself. The image files are collected before that
 * transaction and released after it commits, each only when no remaining Image
 * row holds the same hash and extension, so a file shared with another Design
 * survives. It writes no Event, and a store that is missing or cannot release
 * a file leaks the file without failing the purge. A Design that is not in
 * Trash is refused; an unknown one has nothing to delete.
 */
export function purgeDesign(
  database: Database,
  designId: string,
  store: ImageStore | null,
): PurgeResult {
  const design = database.db
    .select({ id: designs.id, deletedAt: designs.deletedAt })
    .from(designs)
    .where(eq(designs.id, designId))
    .get();

  if (!design) return { kind: "design-missing" };
  if (design.deletedAt === null) return { kind: "not-trashed" };

  const files = filesOf(database.db, designId);

  database.transaction((tx) => {
    tx.delete(designMaterials).where(eq(designMaterials.designId, designId)).run();
    tx.delete(designEvents).where(eq(designEvents.designId, designId)).run();
    tx.delete(images).where(eq(images.designId, designId)).run();
    tx.delete(designs).where(eq(designs.id, designId)).run();
  });

  if (store) {
    for (const file of files) releaseIfUnreferenced(database.db, store, file);
  }

  return { kind: "purged" };
}
