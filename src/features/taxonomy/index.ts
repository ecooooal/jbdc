/**
 * Taxonomy — the owner-managed list of Categories and Collections. It owns
 * name trimming and the optional Collection year; screens only pick from it.
 */
export {
  createCategory,
  createCollection,
  deleteCategory,
  listCategories,
  readTaxonomyNames,
  readTaxonomyNamesFrom,
  taxonomyLabel,
} from "./lib/records";
export type { Collection, TaxonomyNames } from "./lib/records";
