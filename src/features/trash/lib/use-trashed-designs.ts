import { useLiveRead, type LiveReadFields } from "@/features/database/react";
import { trashedDesignsRead, type TrashRows } from "./records";

/** The Trash screen's rows plus the shared read status. */
export type TrashedDesigns = TrashRows & LiveReadFields;

/**
 * Subscribes to the Trash read. A removal, a restore, or a purge lands through
 * it, so the screen never copies a row into its own state.
 */
export function useTrashedDesigns(): TrashedDesigns {
  const { data, error, status } = useLiveRead(trashedDesignsRead);

  return { ...data, error, status };
}
