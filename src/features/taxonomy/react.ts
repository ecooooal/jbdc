/**
 * Taxonomy — React entry point. The pickers read the live lists from here, the
 * management screen owns the list route, and the shared new-entry form is what
 * both that screen and the New design form open. The records and their
 * validation stay on `@/features/taxonomy`.
 */
export { NewEntryForm } from "./components/new-entry-form";
export { TaxonomyScreen } from "./components/taxonomy-screen";
export { useTaxonomy } from "./lib/use-taxonomy";
