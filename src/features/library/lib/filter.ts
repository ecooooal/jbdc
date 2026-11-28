import type { DesignStatus } from "@/features/database";

/** Every Status a Design can hold, in the model's order. */
export const ALL_LIBRARY_STATUSES: readonly DesignStatus[] = [
  "concept",
  "in_development",
  "approved",
  "produced",
  "rejected",
];

/**
 * What narrows the Library: the submitted text, the chosen Statuses, and the
 * chosen Collections and Materials. An empty text, Collection set, or Material
 * set adds no predicate; an empty Status set matches no Design.
 */
export type LibraryFilter = {
  text: string;
  statuses: readonly DesignStatus[];
  collectionIds: readonly string[];
  materialIds: readonly string[];
};

/**
 * What the Library opens on: the four active Statuses, with Rejected
 * unchecked. Session-only — a launch returns to this filter.
 */
export const DEFAULT_LIBRARY_FILTER: LibraryFilter = {
  text: "",
  statuses: ["concept", "in_development", "approved", "produced"],
  collectionIds: [],
  materialIds: [],
};
