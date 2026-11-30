/**
 * History — the append-only Events kept for one Design. It owns the stored
 * diff's keys and shape (`{ field: { from, to } }` with null meaning empty, a
 * `materials` key carrying the Material uses the visit added, removed, or
 * corrected, and an optional `status` key carrying a Status move), the sections
 * a card groups its lines under, the one Event→card derivation that turns an
 * Event into a card's labelled lines, the one call that records a visit's
 * changes, and the read order. The database's one append writes each Event's
 * row and its JSON. The editable field set is the Design's
 * (`DESIGN_EDITABLE_FIELDS`). History holds no visit state: the Edit screen
 * owns the snapshot (ADR-0004). It also forgets the Events it holds for one
 * Design, as that owner's part of a purge.
 */
export { forgetDesign, listDesignEvents, recordEdit, recordImageChange } from "./lib/events";
export type { DesignEvent } from "./lib/events";
