import { sql, type SQL } from "drizzle-orm";
import { designs, type Database } from "@/features/database";
import { readTaxonomyNames } from "@/features/taxonomy";
import { CREATIVE_DIRECTION_FIELDS } from "./creative-direction-fields";
import { listMaterialUses } from "./material-uses";
import type { Design } from "./records";
import { SPECIFICATION_FIELDS } from "./specification-fields";

/**
 * Every value a Design's stored search text holds, in order: its name,
 * description, Specification and Creative direction values, the names its
 * Category and Collection resolve to, and each Material use's Material name and
 * colour.
 *
 * The Collection year is deliberately absent. A year names the season, not the
 * Design, so matching it would return every Design filed in that year rather
 * than the one the Owner asked for; the Collection facet narrows by the entry
 * as a whole, year included, while search stays a name match.
 */
function searchableParts(
  design: Design,
  category: string | null,
  collection: string | null,
  materialUseParts: readonly string[],
): (string | null)[] {
  return [
    design.name,
    design.description,
    ...SPECIFICATION_FIELDS.map(({ field }) => design[field]),
    ...CREATIVE_DIRECTION_FIELDS.map(({ field }) => design[field]),
    category,
    collection,
    ...materialUseParts,
  ];
}

/** Each Material use's name and colour, ready for `searchableParts`. */
function materialUseParts(designId: string, database: Database): string[] {
  return listMaterialUses(database, designId).flatMap((use) => [use.materialName, use.colour]);
}

/**
 * The one `search_text` a Design stores: its searchable values, blanks
 * filtered, joined with one space, and lowercased. It resolves the Design's
 * Category and Collection names and its Material uses from the database, so a
 * caller cannot pass a different name. A taxonomy rename rebuilds the Designs
 * that name the entry; a Material removed after a use was recorded still
 * resolves its name.
 */
export function designSearchText(database: Database, design: Design): string {
  const names = readTaxonomyNames(database);
  const collection = design.collectionId ? names.collections.get(design.collectionId) : undefined;

  return searchableParts(
    design,
    design.categoryId ? (names.categories.get(design.categoryId) ?? null) : null,
    collection?.name ?? null,
    materialUseParts(design.id, database),
  )
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

/** The typed phrase as the stored text holds it: trimmed and lowercased. */
function normalizedSearchText(text: string): string {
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
 * The condition the Library matches a typed phrase with, beside the text that
 * phrase is matched against. The phrase is trimmed and lowercased, and its
 * `%`, `_`, and `\` match themselves rather than acting as wildcards. Text that
 * is empty after trimming answers no condition, so an empty search box keeps
 * the whole Library.
 */
export function designSearchCondition(text: string): SQL | null {
  const phrase = normalizedSearchText(text);

  if (phrase.length === 0) return null;

  return sql`${designs.searchText} like ${`%${escapedLikeText(phrase)}%`} escape '\\'`;
}
