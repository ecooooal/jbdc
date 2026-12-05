import { useLiveRead, type LiveReadFields } from "@/features/database/react";
import { taxonomyManagementRead, type TaxonomyManagement } from "./records";

/** The management screen's rows: the live lists with counts, plus the read status. */
export type TaxonomyManagementView = TaxonomyManagement & LiveReadFields;

/**
 * Subscribes to the lists the management screen maintains. A create, a removal,
 * or any Design write that changes a count lands through this one read, so the
 * screen never copies a row into its own state.
 */
export function useTaxonomyManagement(): TaxonomyManagementView {
  const { data, error, status } = useLiveRead(taxonomyManagementRead);

  return { ...data, error, status };
}
