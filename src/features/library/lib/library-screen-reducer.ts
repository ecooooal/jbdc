import type { DesignStatus } from "@/features/database";
import { ALL_LIBRARY_STATUSES, DEFAULT_LIBRARY_FILTER, type LibraryFilter } from "./filter";

/** How far a pressed tap target dips: slight, never a pop. */
export const PRESS_HIGHLIGHT_SCALE = 0.98;

/** The beat the highlight holds before the tap's route opens. */
export const PRESS_HIGHLIGHT_HOLD_MS = 120;

/** The one facet a filter pill can clear. */
export type LibraryFacet = "status" | "collection" | "material";

/** The pill a press can open: a facet's, or the query's. */
export type LibraryPillFacet = LibraryFacet | "query";

/** Which sheet the Library has open; the filter applies live, search waits on submit. */
export type LibrarySheet = "search" | "filter";

/**
 * The Library's decisions: the card press, the session's filter, the search
 * sheet's unsubmitted draft, and which sheet is open. The filter is
 * session-only — a launch returns to `DEFAULT_LIBRARY_FILTER`.
 */
export type LibraryScreenState = {
  press: { designId: string; phase: "down" | "holding" } | null;
  filter: LibraryFilter;
  /** The search sheet's text, separate from the submitted query until it submits. */
  queryDraft: string;
  sheet: LibrarySheet | null;
};

/** What the Owner did — facts naming the Design, text, or facet that changed. */
export type LibraryScreenEvent =
  | { type: "press-started"; designId: string }
  | { type: "press-released"; designId: string }
  | { type: "card-tapped"; designId: string }
  | { type: "hold-elapsed"; designId: string }
  | { type: "search-pressed" }
  | { type: "filter-pressed" }
  | { type: "query-changed"; text: string }
  | { type: "query-submitted" }
  | { type: "query-cleared" }
  | { type: "sheet-dismissed" }
  | { type: "status-toggled"; status: DesignStatus }
  | { type: "collection-toggled"; collectionId: string }
  | { type: "material-toggled"; materialId: string }
  | { type: "filters-cleared" }
  | { type: "no-match-action-pressed" }
  | { type: "all-statuses-shown" }
  | { type: "pill-pressed"; facet: LibraryPillFacet }
  | { type: "facet-pill-cleared"; facet: LibraryFacet };

/** The work the surface declares: a beat, or a route. */
export type LibraryScreenEffect =
  { type: "hold-cards-open"; designId: string } | { type: "open-design"; designId: string };

/** What one Library event settled and the work it asked for. */
export type LibraryScreenResult = {
  state: LibraryScreenState;
  effects: LibraryScreenEffect[];
};

/** Nothing is pressed, the filter is default, and no sheet is open. */
export function createInitialLibraryScreenState(): LibraryScreenState {
  return {
    press: null,
    filter: DEFAULT_LIBRARY_FILTER,
    queryDraft: DEFAULT_LIBRARY_FILTER.text,
    sheet: null,
  };
}

/** Whether a facet value is in a chosen list. */
function toggled<T>(values: readonly T[], value: T): T[] {
  return values.includes(value)
    ? values.filter((candidate) => candidate !== value)
    : [...values, value];
}

/**
 * Who opens when. A touch-down dips the card; a lift before the tap ends it. A
 * tap raises the highlight into its held beat and declares that beat; while
 * that beat holds, another tap is ignored. The beat's elapsing clears the
 * highlight and declares the route, but a late beat for a Design the surface
 * has moved on from opens nothing. A lift during the beat is not the end of
 * it: the highlight stays up until the beat elapses.
 *
 * Search opens on the submitted query, and typing only fills its draft.
 * Submitting trims the text into the filter and closes; dismissing keeps the
 * query and drops the draft. The filter sheet applies each choice live, so
 * closing it writes nothing. Clear filters resets the three facets and keeps
 * the query; a pill's X resets only its own facet.
 */
export function libraryScreenReducer(
  state: LibraryScreenState,
  event: LibraryScreenEvent,
): LibraryScreenResult {
  switch (event.type) {
    case "press-started":
      return {
        state: { ...state, press: { designId: event.designId, phase: "down" } },
        effects: [],
      };

    case "press-released":
      return state.press?.designId === event.designId && state.press.phase === "down"
        ? { state: { ...state, press: null }, effects: [] }
        : { state, effects: [] };

    case "card-tapped":
      return state.press?.phase === "holding"
        ? { state, effects: [] }
        : {
            state: { ...state, press: { designId: event.designId, phase: "holding" } },
            effects: [{ type: "hold-cards-open", designId: event.designId }],
          };

    case "hold-elapsed":
      return state.press?.designId === event.designId && state.press.phase === "holding"
        ? {
            state: { ...state, press: null },
            effects: [{ type: "open-design", designId: event.designId }],
          }
        : { state, effects: [] };

    case "search-pressed":
      return {
        state: { ...state, sheet: "search", queryDraft: state.filter.text },
        effects: [],
      };

    case "filter-pressed":
      return { state: { ...state, sheet: "filter" }, effects: [] };

    case "query-changed":
      return { state: { ...state, queryDraft: event.text }, effects: [] };

    case "query-submitted": {
      const text = state.queryDraft.trim();

      return {
        state: {
          ...state,
          filter: { ...state.filter, text },
          queryDraft: text,
          sheet: null,
        },
        effects: [],
      };
    }

    case "query-cleared":
      return {
        state: { ...state, filter: { ...state.filter, text: "" }, queryDraft: "" },
        effects: [],
      };

    case "sheet-dismissed":
      return {
        state: { ...state, sheet: null, queryDraft: state.filter.text },
        effects: [],
      };

    case "status-toggled":
      return {
        state: {
          ...state,
          filter: {
            ...state.filter,
            statuses: toggled(state.filter.statuses, event.status),
          },
        },
        effects: [],
      };

    case "collection-toggled":
      return {
        state: {
          ...state,
          filter: {
            ...state.filter,
            collectionIds: toggled(state.filter.collectionIds, event.collectionId),
          },
        },
        effects: [],
      };

    case "material-toggled":
      return {
        state: {
          ...state,
          filter: {
            ...state.filter,
            materialIds: toggled(state.filter.materialIds, event.materialId),
          },
        },
        effects: [],
      };

    case "filters-cleared":
      return {
        state: {
          ...state,
          filter: {
            ...state.filter,
            statuses: DEFAULT_LIBRARY_FILTER.statuses,
            collectionIds: DEFAULT_LIBRARY_FILTER.collectionIds,
            materialIds: DEFAULT_LIBRARY_FILTER.materialIds,
          },
        },
        effects: [],
      };

    case "no-match-action-pressed":
      return {
        state: { ...state, filter: DEFAULT_LIBRARY_FILTER, queryDraft: "" },
        effects: [],
      };

    case "all-statuses-shown":
      return {
        state: {
          ...state,
          filter: { ...state.filter, statuses: [...ALL_LIBRARY_STATUSES] },
        },
        effects: [],
      };

    case "pill-pressed":
      return event.facet === "query"
        ? {
            state: { ...state, sheet: "search", queryDraft: state.filter.text },
            effects: [],
          }
        : { state: { ...state, sheet: "filter" }, effects: [] };

    case "facet-pill-cleared":
      return {
        state: {
          ...state,
          filter:
            event.facet === "status"
              ? { ...state.filter, statuses: DEFAULT_LIBRARY_FILTER.statuses }
              : event.facet === "collection"
                ? { ...state.filter, collectionIds: DEFAULT_LIBRARY_FILTER.collectionIds }
                : { ...state.filter, materialIds: DEFAULT_LIBRARY_FILTER.materialIds },
        },
        effects: [],
      };
  }
}

/** Whether two Status lists hold the same values, whatever their order. */
function sameStatuses(left: readonly DesignStatus[], right: readonly DesignStatus[]): boolean {
  return left.length === right.length && left.every((status) => right.includes(status));
}

/** Whether the Statuses, Collections, and Materials all sit on their defaults. */
export function hasDefaultFacets(filter: LibraryFilter): boolean {
  return (
    sameStatuses(filter.statuses, DEFAULT_LIBRARY_FILTER.statuses) &&
    filter.collectionIds.length === 0 &&
    filter.materialIds.length === 0
  );
}

/**
 * Whether the filter still sits on its defaults. The text must be empty, and
 * the Statuses, Collections, and Materials must all sit on their defaults.
 */
export function isDefaultLibraryFilter(filter: LibraryFilter): boolean {
  return filter.text.length === 0 && hasDefaultFacets(filter);
}

/** The owner-facing names a facet pill resolves from the live lists. */
export type LibraryPillNames = {
  status: (status: DesignStatus) => string;
  collection: (id: string) => string;
  material: (id: string) => string;
};

/**
 * One active filter, named for the Owner: the submitted query, or a facet that
 * differs from its default. One value is named; several are counted. Pills are
 * derived, never stored.
 */
export type LibraryPill =
  | { kind: "query"; text: string }
  | { kind: "status"; value: string }
  | { kind: "collection"; value: string }
  | { kind: "material"; value: string };

/** The pills the header shows, in reading order. */
export function libraryPills(filter: LibraryFilter, names: LibraryPillNames): LibraryPill[] {
  const pills: LibraryPill[] = [];

  if (filter.text.length > 0) pills.push({ kind: "query", text: filter.text });

  if (!sameStatuses(filter.statuses, DEFAULT_LIBRARY_FILTER.statuses)) {
    pills.push({
      kind: "status",
      value:
        filter.statuses.length === 1
          ? names.status(filter.statuses[0])
          : String(filter.statuses.length),
    });
  }

  if (filter.collectionIds.length > 0) {
    pills.push({
      kind: "collection",
      value:
        filter.collectionIds.length === 1
          ? names.collection(filter.collectionIds[0])
          : String(filter.collectionIds.length),
    });
  }

  if (filter.materialIds.length > 0) {
    pills.push({
      kind: "material",
      value:
        filter.materialIds.length === 1
          ? names.material(filter.materialIds[0])
          : String(filter.materialIds.length),
    });
  }

  return pills;
}

/** What an empty result means, named by the state the screen shows. */
export type LibraryEmptyState = "empty-library" | "no-active" | "no-match";

/** The result the empty-state rule reads: how many rows, and whether any live Design exists. */
export type LibraryReadSummary = {
  designCount: number;
  catalogHasDesigns: boolean;
};

/**
 * The label of the one action a no-match result offers, named by what it
 * clears: the query alone, the facets alone, or both.
 */
export function libraryNoMatchActionLabel(filter: LibraryFilter): string {
  const hasText = filter.text.length > 0;

  if (hasText && !hasDefaultFacets(filter)) return "Clear filters and search";

  return hasText ? "Clear search" : "Clear filters";
}

/**
 * Why the Library is empty: nothing in the catalog, the default filter hiding
 * the only Designs, or a filter that matches nothing. A result that has rows
 * chooses no empty state.
 */
export function libraryEmptyState(
  filter: LibraryFilter,
  read: LibraryReadSummary,
): LibraryEmptyState | null {
  if (read.designCount > 0) return null;
  if (!read.catalogHasDesigns) return "empty-library";

  return isDefaultLibraryFilter(filter) ? "no-active" : "no-match";
}
