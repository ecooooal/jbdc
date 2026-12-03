import type { Database } from "@/features/database";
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
