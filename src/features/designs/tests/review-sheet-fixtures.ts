/**
 * Fixtures shared by the review sheet's suites. `CURRENT` and `CHOICES` are
 * the Design and taxonomy names both suites read, and `reviewSheetState`
 * builds the literal state the rendered suite surfaces, so it supplies its
 * rows instead of driving the reducer to produce them.
 */
import type { DesignFields } from "../lib/records";
import type {
  ReviewSheetChoices,
  ReviewSheetRow,
  ReviewSheetState,
} from "../lib/review-sheet-reducer";
import { EMPTY_CREATIVE_DIRECTION, EMPTY_SPECIFICATION } from "./edit-design-fixtures";

export const CURRENT: DesignFields = {
  name: "Silk slip dress",
  description: null,
  categoryId: "category-dress",
  collectionId: null,
  ...EMPTY_SPECIFICATION,
  neckline: "Square neck",
  ...EMPTY_CREATIVE_DIRECTION,
};

export const CHOICES: ReviewSheetChoices = {
  byName: {
    categoryId: { Dress: "category-dress", Coat: "category-coat" },
    collectionId: { SS24: "collection-ss24", Spring: "collection-spring" },
  },
  currentNames: {
    categoryId: { "category-dress": "Dress" },
    collectionId: { "collection-spring": "Spring (2027)" },
  },
};

const ROWS: readonly ReviewSheetRow[] = [
  {
    field: "categoryId",
    label: "Category",
    section: "identity",
    from: "Dress",
    to: "Coat",
    value: "category-coat",
    checked: false,
    unreadable: false,
  },
  {
    field: "silhouette",
    label: "Silhouette",
    section: "specification",
    from: null,
    to: "Wide lapel",
    value: "Wide lapel",
    checked: true,
    unreadable: false,
  },
  {
    field: "neckline",
    label: "Neckline",
    section: "specification",
    from: "Square neck",
    to: "V neck",
    value: "V neck",
    checked: false,
    unreadable: false,
  },
];

/** A Review sheet over `CURRENT`: the settled rows the rendered suite reads. */
export function reviewSheetState(overrides: Partial<ReviewSheetState> = {}): ReviewSheetState {
  return {
    phase: "review",
    generation: 7,
    transcript: "a cream wool coat",
    rows: [...ROWS],
    pending: false,
    manualFields: [],
    speechError: null,
    current: CURRENT,
    choices: CHOICES,
    ...overrides,
  };
}
