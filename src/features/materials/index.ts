/**
 * Materials — the owner-managed list a Design's Material uses draw from. It
 * owns the Material name policy the shared name rule judges with, duplicate
 * refusal, restoring a removed name, and the name read that still resolves a
 * soft-deleted Material. A design reaches its Materials through Material uses,
 * which belong to the Design aggregate.
 */
export { createMaterial, MATERIAL_NAME_POLICY, readMaterialNames } from "./lib/records";
export type { Material } from "./lib/records";
