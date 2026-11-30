/**
 * Designs — the Design record module. It owns the editable field set, name
 * validation, identity and timestamps on create, the `search_text` every
 * edit rebuilds, the Status move and the Events a rejection and a later
 * decision record, the one Status label rule, and the forget of one Design and
 * its Material uses.
 */
export { DESIGN_EDITABLE_FIELDS, DESIGN_IDENTITY_FIELDS, designFieldLabel } from "./lib/fields";
export type { DesignEditableField } from "./lib/fields";
export { DESIGN_SECTIONS } from "./lib/sections";
export type { DesignSectionTab } from "./lib/sections";
export {
  createDesign,
  forgetDesign,
  getDesign,
  getDesignDetail,
  rebuildTaxonomySearchText,
  writeDesign,
} from "./lib/records";
export type { Design, DesignFields, MaterialUse, MaterialUsesPair } from "./lib/records";
export { designChange } from "./lib/design-change";
export type { DesignChange, DesignFieldChange } from "./lib/design-change";
export { designStatusLabel } from "./lib/status";
export { changeStatus, recordDecision } from "./lib/status-writes";
export type { StatusMove } from "./lib/status-writes";
