import { and, desc, eq, isNotNull } from "drizzle-orm";
import {
  categories,
  collections,
  declareLiveRead,
  designs,
  type Database,
  type LiveReadDeclaration,
} from "@/features/database";
import { getDesign, type Design } from "@/features/designs";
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

/**
 * Returns one Design from Trash: it clears the deleted time and moves the
 * updated time, so the Design returns to the top of the Library. It writes no
 * Event and touches nothing else, so the Design keeps its History and images.
 * A row that is unknown or not in Trash is not a restore, so it answers null.
 */
export function restoreDesign(
  database: Database,
  designId: string,
  now: number = Date.now(),
): Design | null {
  const trashed = database.db
    .select({ id: designs.id })
    .from(designs)
    .where(and(eq(designs.id, designId), isNotNull(designs.deletedAt)))
    .get();

  if (!trashed) return null;

  database.db
    .update(designs)
    .set({ deletedAt: null, updatedAt: now })
    .where(eq(designs.id, designId))
    .run();

  return getDesign(database, designId);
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
  const names = readTaxonomyNames(database);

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
