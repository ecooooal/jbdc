import { and, desc, eq, exists, inArray, isNull, sql } from "drizzle-orm";
import {
  categories,
  collections,
  declareLiveRead,
  designMaterials,
  designs,
  images,
  type Database,
  type DesignStatus,
  type LiveReadDeclaration,
} from "@/features/database";
import { coverOf, type Image } from "@/features/images";
import { readTaxonomyNames, taxonomyLabel } from "@/features/taxonomy";
import { DEFAULT_LIBRARY_FILTER, type LibraryFilter } from "./filter";

export type LibraryDesign = {
  id: string;
  name: string;
  category: string | null;
  collection: string | null;
  status: DesignStatus;
  updatedAt: number;
  /** The image that represents the design in the grid; null when it has none. */
  cover: Image | null;
};

type LibraryDesignRow = {
  id: string;
  name: string;
  categoryId: string | null;
  collectionId: string | null;
  status: DesignStatus;
  updatedAt: number;
};

/**
 * The literal text a name, a description, or a taxonomy entry must contain.
 * Trimmed and lowercased to match the `search_text` the write path maintains.
 */
function normalizedText(text: string): string {
  return text.trim().toLowerCase();
}

/**
 * `LIKE` metacharacters as their literal characters. The backslash escapes the
 * escape character itself, so a stored backslash stays one backslash.
 */
function escapedLikeText(text: string): string {
  return text.replace(/[\\%_]/g, (character) => `\\${character}`);
}

/**
 * The Library's filtered query: the chosen Statuses, Collections, Materials,
 * and the literal text over `search_text`, with no soft-deleted rows, most
 * recently updated first. Within one facet the values are ORed; across facets
 * and the text they are ANDed. An empty Status set can match no row; an empty
 * text, Collection set, or Material set adds no predicate.
 *
 * Module-private: only this module's own reads name it.
 */
function libraryDesignsQuery(database: Database, filter: LibraryFilter) {
  if (filter.statuses.length === 0) return null;

  const text = normalizedText(filter.text);
  const predicates = [isNull(designs.deletedAt), inArray(designs.status, [...filter.statuses])];

  if (text.length > 0) {
    predicates.push(sql`${designs.searchText} like ${`%${escapedLikeText(text)}%`} escape '\\'`);
  }

  if (filter.collectionIds.length > 0) {
    predicates.push(inArray(designs.collectionId, [...filter.collectionIds]));
  }

  if (filter.materialIds.length > 0) {
    predicates.push(
      exists(
        database.db
          .select({ one: sql`1` })
          .from(designMaterials)
          .where(
            and(
              eq(designMaterials.designId, designs.id),
              inArray(designMaterials.materialId, [...filter.materialIds]),
            ),
          ),
      ),
    );
  }

  return database.db
    .select({
      id: designs.id,
      name: designs.name,
      categoryId: designs.categoryId,
      collectionId: designs.collectionId,
      status: designs.status,
      updatedAt: designs.updatedAt,
    })
    .from(designs)
    .where(and(...predicates))
    .orderBy(desc(designs.updatedAt));
}

function withTaxonomyNames(database: Database, rows: LibraryDesignRow[]): LibraryDesign[] {
  const names = readTaxonomyNames(database.db);
  const covers = coversFor(
    database,
    rows.map((row) => row.id),
  );

  return rows.map((row) => {
    const collection = row.collectionId ? names.collections.get(row.collectionId) : undefined;

    return {
      id: row.id,
      name: row.name,
      category: row.categoryId ? (names.categories.get(row.categoryId) ?? null) : null,
      collection: collection ? taxonomyLabel(collection) : null,
      status: row.status,
      updatedAt: row.updatedAt,
      cover: covers.get(row.id) ?? null,
    };
  });
}

/**
 * Each design's Cover, read for the whole page in one query and derived by the
 * images module's one rule. A design with no images is simply absent, so the
 * card falls back to the placeholder.
 */
function coversFor(database: Database, designIds: readonly string[]): Map<string, Image> {
  const covers = new Map<string, Image>();

  if (designIds.length === 0) return covers;

  const rows = database.db
    .select()
    .from(images)
    .where(inArray(images.designId, [...designIds]))
    .all();
  const byDesign = new Map<string, Image[]>();

  for (const row of rows) {
    const stored = byDesign.get(row.designId);

    if (stored) stored.push(row);
    else byDesign.set(row.designId, [row]);
  }

  for (const [designId, stored] of byDesign) {
    const cover = coverOf(stored);

    if (cover) covers.set(designId, cover);
  }

  return covers;
}

/**
 * Runs the filtered query once. The screen uses the live hook instead. An
 * empty Status set returns no Designs without querying, because no row can
 * satisfy a facet the Owner cleared.
 */
export function listLibraryDesigns(
  database: Database,
  filter: LibraryFilter = DEFAULT_LIBRARY_FILTER,
): LibraryDesign[] {
  const query = libraryDesignsQuery(database, filter);

  return query ? withTaxonomyNames(database, query.all()) : [];
}

/** Whether the catalog holds any Design that is not in Trash, whatever its Status. */
export function catalogHasDesigns(database: Database): boolean {
  return (
    database.db
      .select({ id: designs.id })
      .from(designs)
      .where(isNull(designs.deletedAt))
      .limit(1)
      .get() !== undefined
  );
}

/** The one row shape the Library's live read produces, before status. */
export type LibraryRows = {
  designs: LibraryDesign[];
  catalogHasDesigns: boolean;
};

/**
 * The Library read: the filtered rows, whether the catalog holds a live Design,
 * and every table it watches. The names come from the taxonomy name read, but a
 * rename or a delete still has to re-run this read, so those tables are
 * declared here; the Cover is derived from the images table and the Material
 * facet joins the uses, so both are declared too (ADR-0005).
 */
export function libraryDesignsRead(
  filter: LibraryFilter = DEFAULT_LIBRARY_FILTER,
): LiveReadDeclaration<LibraryRows> {
  return declareLiveRead<LibraryRows>({
    tables: [designs, designMaterials, images, categories, collections],
    read: (database) => ({
      designs: listLibraryDesigns(database, filter),
      catalogHasDesigns: catalogHasDesigns(database),
    }),
    empty: { designs: [], catalogHasDesigns: false },
  });
}
