import { useMemo } from "react";
import { useLiveRead, type LiveReadFields } from "@/features/database/react";
import { DEFAULT_LIBRARY_FILTER, type LibraryFilter } from "./filter";
import { libraryDesignsRead, type LibraryRows } from "./query";

/** The Library's designs plus the shared status. */
export type LibraryDesigns = LibraryRows & LiveReadFields;

/**
 * Subscribes to the Library's filtered read through the one live read.
 * Creates, edits, taxonomy renames, Material use changes, and Cover changes
 * land without a manual refresh. The filter object comes from the surface
 * reducer, so its identity is what re-runs the read.
 */
export function useLibraryDesigns(filter: LibraryFilter = DEFAULT_LIBRARY_FILTER): LibraryDesigns {
  const declaration = useMemo(() => libraryDesignsRead(filter), [filter]);
  const { data, error, status } = useLiveRead(declaration);

  return { ...data, error, status };
}
