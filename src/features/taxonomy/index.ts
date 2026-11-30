/**
 * Taxonomy — the owner-managed list of Categories and Collections. It owns
 * name trimming and the optional Collection year, the in-place rename, and
 * soft deletion; screens only pick from it.
 */
export {
  collectionYearFromInput,
  createCategory,
  createCollection,
  deleteCategory,
  listCategories,
  readTaxonomyNames,
  renameCategory,
  renameCollection,
  taxonomyLabel,
} from "./lib/records";
export type { Collection, RenameEntry, TaxonomyNames } from "./lib/records";
