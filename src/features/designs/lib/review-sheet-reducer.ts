import {
  DESIGN_CHOICE_FIELDS,
  DESIGN_IDENTITY_FIELDS,
  designFieldLabel,
  type DesignChoiceEditableField,
  type DesignEditableField,
} from "./fields";
import type { DesignFields, DesignPatch } from "./records";
import { DESIGN_SECTIONS, type DesignSectionTab } from "./sections";

/**
 * The review sheet's decisions, on the Edit surface beside the dictation
 * reducer — a sibling, not an extension of it. The dictation reducer owns
 * the microphone; this reducer owns what a settled Transcript proposes:
 * progressively arriving rows, each checked only when its field was empty,
 * grouped as the form groups them. It never writes the Design: Apply
 * declares one `apply-candidates` effect carrying the accepted subset, and
 * the Edit visit performs it through its own write effect. Every outcome
 * names the generation it belongs to, and a dismissal bumps the counter,
 * so a late result from a dismissed sheet arrives nowhere.
 */

/** The three groups the form reads in, in the form's own order. Identity stays local: the form's sections do not model it. */
export type ReviewSheetSection = "identity" | DesignSectionTab;

/** One proposed change, as the sheet shows it: a from → to. Nothing is editable. */
export type ReviewSheetRow = {
  field: DesignEditableField;
  /** The form's own label for the field. */
  label: string;
  section: ReviewSheetSection;
  /** The field's current value, resolved: a taxonomy name for a choice. Null is empty. */
  from: string | null;
  /** The proposed value, resolved the same way. Null when the row cannot be read. */
  to: string | null;
  /** The storable value Apply writes: the text itself, or the choice's id. Null when unreadable. */
  value: string | null;
  checked: boolean;
  /** A rejected value, or a choice that no longer resolves: shown as "could not read", no checkbox. */
  unreadable: boolean;
};

/**
 * How choice candidates resolve. A candidate arrives as a taxonomy *name*
 * (the extraction passes read names, never ids); the sheet shows the taxonomy's
 * label and carries ids, so both directions arrive: `byName` turns a candidate
 * name into the id it would store, and `currentNames` turns an id — a stored
 * one, or the one `byName` just resolved — into the label the row shows.
 * A stored id absent here no longer resolves.
 */
export type ReviewSheetChoices = {
  byName: Partial<Record<DesignChoiceEditableField, Readonly<Record<string, string>>>>;
  currentNames: Partial<Record<DesignChoiceEditableField, Readonly<Record<string, string>>>>;
};

export type ReviewSheetPhase = "closed" | "transcribing" | "sorting" | "review" | "speech-error";

export type ReviewSheetState = {
  phase: ReviewSheetPhase;
  /** The run's identity: supplied on open, bumped on dismiss and apply so late results are inert. */
  generation: number;
  /** The final Transcript the proposals were read from, beside the fields. */
  transcript: string;
  rows: ReviewSheetRow[];
  /** True until the last row lands; Apply is disabled while any row is pending. */
  pending: boolean;
  /** Labels of the fields to enter by hand, on the extraction-failure exit. */
  manualFields: string[];
  /** The one sentence a speech failure left, on the speech-error exit. */
  speechError: string | null;
  /** The row the sheet opened against: what every from and every default reads. */
  current: DesignFields | null;
  choices: ReviewSheetChoices | null;
};

/** What the outside world reported: pipeline outcomes and the owner's presses. */
export type ReviewSheetEvent =
  | {
      type: "sheet-opened";
      generation: number;
      transcript: string;
      current: DesignFields;
      choices: ReviewSheetChoices;
    }
  | { type: "transcript-arrived"; generation: number; transcript: string }
  | {
      type: "rows-arrived";
      generation: number;
      /** Proposed values by field key: text itself, or a taxonomy name for a choice. */
      candidates: Readonly<Record<string, string>>;
      /** Values the validator rejected, each as unreadable. */
      rejected?: readonly { key: string; value: string; reason: string }[];
      /** True when this batch is the last: no row is still pending after it. */
      complete: boolean;
    }
  | { type: "extraction-failed"; generation: number; manualFields: readonly string[] }
  | { type: "speech-failed"; generation: number; message: string }
  | { type: "row-toggled"; field: DesignEditableField }
  | { type: "section-toggled"; section: ReviewSheetSection }
  | { type: "apply-pressed" }
  | { type: "dismiss-pressed" };

/**
 * The work the sheet asks for. `apply-candidates` — the Edit visit performs
 * it as one visit fact folding into its existing write effect; the sheet
 * never writes the Design directly. `discarded` — a dismissal while rows
 * were pending: the bridge discards the dictation run beside it.
 */
export type ReviewSheetEffect =
  { type: "apply-candidates"; patch: DesignPatch } | { type: "discarded" };

export type ReviewSheetResult = {
  state: ReviewSheetState;
  effects: ReviewSheetEffect[];
};

/** The sections in reading order, with the fields each declares, in declaration order. */
const SECTION_FIELDS: readonly {
  section: ReviewSheetSection;
  label: string;
  fields: readonly DesignEditableField[];
}[] = [
  { section: "identity", label: "Identity", fields: DESIGN_IDENTITY_FIELDS },
  ...DESIGN_SECTIONS.map((section) => ({
    section: section.tab,
    label: section.label,
    fields: section.fields.map((field) => field.field),
  })),
];

const SECTION_BY_FIELD = new Map<DesignEditableField, ReviewSheetSection>(
  SECTION_FIELDS.flatMap(({ section, fields }) => fields.map((field) => [field, section] as const)),
);

/** Declaration order across the whole form, group by group. */
const FIELD_ORDER = new Map<DesignEditableField, number>(
  SECTION_FIELDS.flatMap(({ fields }) => fields).map((field, index) => [field, index]),
);

function isChoiceField(field: DesignEditableField): field is DesignChoiceEditableField {
  return DESIGN_CHOICE_FIELDS.some((choice) => choice === field);
}

function isEditableField(key: string): key is DesignEditableField {
  return SECTION_BY_FIELD.has(key as DesignEditableField);
}

export function createInitialReviewSheetState(): ReviewSheetState {
  return {
    phase: "closed",
    generation: 0,
    transcript: "",
    rows: [],
    pending: false,
    manualFields: [],
    speechError: null,
    current: null,
    choices: null,
  };
}

function only(state: ReviewSheetState): ReviewSheetResult {
  return { state, effects: [] };
}

/** The closed sheet after a dismiss or an apply: the generation moves on, so nothing late lands. */
function closed(state: ReviewSheetState): ReviewSheetState {
  return {
    ...createInitialReviewSheetState(),
    generation: state.generation + 1,
  };
}

/** Whether the field held nothing when the sheet opened. */
function wasEmpty(current: DesignFields, field: DesignEditableField): boolean {
  const value = current[field];
  return value === null || (typeof value === "string" && value.trim() === "");
}

/**
 * One candidate row, read against the row the sheet opened on. A choice
 * candidate is a taxonomy name: the row resolves it to the id it would store
 * and shows the taxonomy's label for that id. A stored id with no label, or a
 * candidate name with no id, cannot be read and carries no checkbox.
 */
function rowFor(
  state: ReviewSheetState,
  field: DesignEditableField,
  to: string | null,
  rejected: boolean,
): ReviewSheetRow | null {
  const current = state.current;
  const choices = state.choices;

  if (!current) return null;

  const section = SECTION_BY_FIELD.get(field) ?? "identity";
  const label = designFieldLabel(field);

  if (isChoiceField(field)) {
    const storedId = current[field];
    const fromName = storedId === null ? null : (choices?.currentNames[field]?.[storedId] ?? null);
    const unresolvedFrom = storedId !== null && fromName === null;
    const resolvedId = to === null ? null : (choices?.byName[field]?.[to] ?? null);
    // The match reads the spoken name; the row reads the taxonomy's label for
    // the id that name resolved to, so a year-bearing Collection keeps its year.
    const toLabel =
      to === null || resolvedId === null ? to : (choices?.currentNames[field]?.[resolvedId] ?? to);
    const unreadable = rejected || unresolvedFrom || resolvedId === null;

    return {
      field,
      label,
      section,
      from: fromName,
      to: unreadable ? null : toLabel,
      value: unreadable ? null : resolvedId,
      checked: !unreadable && storedId === null,
      unreadable,
    };
  }

  const from = current[field] as string | null;
  const unreadable = rejected;

  return {
    field,
    label,
    section,
    from,
    to: unreadable ? null : to,
    value: unreadable ? null : to,
    checked: !unreadable && wasEmpty(current, field),
    unreadable,
  };
}

/** The rows one batch proposes, in the form's declaration order. */
function batchRows(
  state: ReviewSheetState,
  candidates: Readonly<Record<string, string>>,
  rejected: readonly { key: string }[],
): ReviewSheetRow[] {
  const rows: ReviewSheetRow[] = [];
  const rejectedKeys = new Set(rejected.map((entry) => entry.key));

  for (const [key, value] of Object.entries(candidates)) {
    if (!isEditableField(key) || rejectedKeys.has(key)) continue;
    const row = rowFor(state, key, value, false);
    if (row) rows.push(row);
  }

  for (const entry of rejected) {
    if (!isEditableField(entry.key)) continue;
    if (rows.some((row) => row.field === entry.key)) continue;
    const row = rowFor(state, entry.key, null, true);
    if (row) rows.push(row);
  }

  return rows;
}

/**
 * A new batch over the rows already on screen. A restated field keeps the
 * owner's toggle; a field the batch does not mention keeps its row, so the
 * rule-owned rows stand while the model's rows append under their section.
 */
function withBatchRows(state: ReviewSheetState, incoming: ReviewSheetRow[]): ReviewSheetRow[] {
  const checkedByField = new Map(state.rows.map((row) => [row.field, row.checked]));
  const merged = new Map(state.rows.map((row) => [row.field, row]));

  for (const row of incoming) {
    const carried = checkedByField.get(row.field);
    merged.set(
      row.field,
      carried === undefined ? row : { ...row, checked: row.unreadable ? false : carried },
    );
  }

  return [...merged.values()].sort(
    (left, right) => (FIELD_ORDER.get(left.field) ?? 0) - (FIELD_ORDER.get(right.field) ?? 0),
  );
}

/**
 * A sheet whose extraction settled with nothing to show: no row arrived and
 * none is still on its way. Neither empty state — an extraction that ran and
 * found nothing, or a failed one — reaches "Review" or offers Apply; a sheet
 * whose rows are still arriving is not this state, so Apply stays offered,
 * disabled, until they land.
 */
export function reviewSheetIsSettledEmpty(state: ReviewSheetState): boolean {
  return state.phase === "review" && !state.pending && state.rows.length === 0;
}

/**
 * The stage line the sheet announces: Sorting into fields until the last row
 * lands, then Review. A settled sheet with no rows has nothing to review, so
 * neither empty state reaches "Review" and the line is absent there.
 */
export function reviewSheetStage(state: ReviewSheetState): string | null {
  switch (state.phase) {
    case "transcribing":
      return "Transcribing…";
    case "sorting":
      return "Sorting into fields";
    case "review":
      if (reviewSheetIsSettledEmpty(state)) return null;
      return state.pending ? "Sorting into fields" : "Review";
    case "closed":
    case "speech-error":
      return null;
  }
}

/** The accepted subset: every checked, readable row's storable value, as the one patch Apply writes. */
export function reviewSheetAcceptedPatch(state: ReviewSheetState): DesignPatch {
  const patch: DesignPatch = {};

  for (const row of state.rows) {
    if (row.checked && !row.unreadable && row.value !== null) {
      (patch as Record<string, string>)[row.field] = row.value;
    }
  }

  return patch;
}

/**
 * Whether the footer offers Apply at all. A speech failure and a settled
 * empty Review sheet offer none — their one line stands alone — while rows
 * still arriving keep Apply offered, disabled until they land.
 */
export function reviewSheetOffersApply(state: ReviewSheetState): boolean {
  if (state.phase === "closed" || state.phase === "speech-error") return false;
  return !reviewSheetIsSettledEmpty(state);
}

/** Apply is offered only in Review, with no row pending and at least one row checked. */
export function reviewSheetCanApply(state: ReviewSheetState): boolean {
  return (
    state.phase === "review" &&
    !state.pending &&
    state.rows.some((row) => row.checked && !row.unreadable)
  );
}

/**
 * A completed extraction that proposed nothing: it says so plainly and offers
 * no Apply. Reserved for an extraction that ran — when the extraction failed
 * on an empty sheet, the enter-by-hand line stands alone instead.
 */
export function reviewSheetHasNothingToAdd(state: ReviewSheetState): boolean {
  return reviewSheetIsSettledEmpty(state) && state.manualFields.length === 0;
}

export type ReviewSheetSectionView = {
  section: ReviewSheetSection;
  label: string;
  rows: ReviewSheetRow[];
  /** The one-tap bulk word, or null where the section carries no toggle: Identity, and empty sections. */
  toggleLabel: "All" | "None" | null;
};

/** The sheet's sections as it reads them: only sections a row touches, in reading order. */
export function reviewSheetSections(state: ReviewSheetState): ReviewSheetSectionView[] {
  const views: ReviewSheetSectionView[] = [];

  for (const { section, label } of SECTION_FIELDS) {
    const rows = state.rows.filter((row) => row.section === section);
    if (rows.length === 0) continue;

    const readable = rows.filter((row) => !row.unreadable);
    const toggleLabel: ReviewSheetSectionView["toggleLabel"] =
      section === "identity" || readable.length === 0
        ? null
        : readable.every((row) => row.checked)
          ? "None"
          : "All";

    views.push({ section, label, rows, toggleLabel });
  }

  return views;
}

export function reviewSheetReducer(
  state: ReviewSheetState,
  event: ReviewSheetEvent,
): ReviewSheetResult {
  switch (event.type) {
    case "sheet-opened": {
      if (state.phase !== "closed") return only(state);

      return only({
        ...createInitialReviewSheetState(),
        phase: event.transcript.trim() === "" ? "transcribing" : "sorting",
        generation: event.generation,
        transcript: event.transcript,
        pending: true,
        current: event.current,
        choices: event.choices,
      });
    }
    case "transcript-arrived": {
      if (event.generation !== state.generation) return only(state);
      if (state.phase === "review") return only({ ...state, transcript: event.transcript });
      if (state.phase !== "transcribing" && state.phase !== "sorting") return only(state);

      return only({ ...state, phase: "sorting", transcript: event.transcript });
    }
    case "rows-arrived": {
      if (event.generation !== state.generation) return only(state);
      if (state.phase === "closed" || state.phase === "speech-error") return only(state);

      return only({
        ...state,
        phase: "review",
        pending: !event.complete,
        rows: withBatchRows(state, batchRows(state, event.candidates, event.rejected ?? [])),
      });
    }
    case "extraction-failed": {
      if (event.generation !== state.generation) return only(state);
      if (state.phase === "closed" || state.phase === "speech-error") return only(state);

      return only({
        ...state,
        phase: "review",
        pending: false,
        manualFields: event.manualFields
          .filter(isEditableField)
          .map((field) => designFieldLabel(field)),
      });
    }
    case "speech-failed": {
      if (event.generation !== state.generation) return only(state);
      if (state.phase === "closed") return only(state);

      return only({
        ...state,
        phase: "speech-error",
        pending: false,
        speechError: event.message,
      });
    }
    case "row-toggled": {
      if (state.phase !== "review" && state.phase !== "sorting") return only(state);

      return only({
        ...state,
        rows: state.rows.map((row) =>
          row.field === event.field && !row.unreadable ? { ...row, checked: !row.checked } : row,
        ),
      });
    }
    case "section-toggled": {
      if (event.section === "identity") return only(state);
      if (state.phase !== "review" && state.phase !== "sorting") return only(state);

      const readable = state.rows.filter((row) => row.section === event.section && !row.unreadable);
      if (readable.length === 0) return only(state);

      const checkAll = readable.some((row) => !row.checked);

      return only({
        ...state,
        rows: state.rows.map((row) =>
          row.section === event.section && !row.unreadable ? { ...row, checked: checkAll } : row,
        ),
      });
    }
    case "apply-pressed": {
      if (!reviewSheetCanApply(state)) return only(state);

      return {
        state: closed(state),
        effects: [{ type: "apply-candidates", patch: reviewSheetAcceptedPatch(state) }],
      };
    }
    case "dismiss-pressed": {
      if (state.phase === "closed") return only(state);

      return {
        state: closed(state),
        effects: state.pending ? [{ type: "discarded" }] : [],
      };
    }
  }
}
