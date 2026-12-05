/**
 * Taxonomy — the owner-managed list of Categories and Collections. It owns the
 * Category and Collection name policies the shared name rule judges with, the
 * optional Collection year, the in-place rename, and soft deletion; screens
 * only pick from it.
 */
export {
  deleteCategory,
  listCategories,
  readTaxonomyNames,
  renameCategory,
  renameCollection,
  renameTaxonomyEntry,
  taxonomyLabel,
} from "./lib/records";
export type { Collection, RenameEntry, TaxonomyNames } from "./lib/records";
