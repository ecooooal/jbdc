import type { NamePolicy } from "@/shared/lib/name-rule";

/** A name is trimmed and must survive trimming; this is the only cap. */
export const DESIGN_NAME_MAX_LENGTH = 120;

/** The Design's name policy: the shared rule judges its text with this cap and noun. */
export const DESIGN_NAME_POLICY: NamePolicy = {
  cap: DESIGN_NAME_MAX_LENGTH,
  noun: "design",
};
