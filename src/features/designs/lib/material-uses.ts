import { eq } from "drizzle-orm";
import type { Database, MaterialUseRole } from "@/features/database";
import { designMaterials, MATERIAL_USE_ROLES } from "@/features/database";
import { readMaterialNames } from "@/features/materials";

/** A Material use with the Material's name resolved, as the search text and tables show it. */
export type MaterialUse = {
  id: string;
  designId: string;
  materialId: string;
  materialName: string;
  colour: string;
  role: MaterialUseRole;
  createdAt: number;
};

const MATERIAL_USE_ROLE_ORDER = Object.fromEntries(
  MATERIAL_USE_ROLES.map((role, index) => [role, index]),
) as Record<MaterialUseRole, number>;

/** Orders Material uses by role (main, secondary, other), then Material name. */
export function compareMaterialUses(left: MaterialUse, right: MaterialUse): number {
  return (
    MATERIAL_USE_ROLE_ORDER[left.role] - MATERIAL_USE_ROLE_ORDER[right.role] ||
    left.materialName.localeCompare(right.materialName) ||
    left.createdAt - right.createdAt ||
    left.id.localeCompare(right.id)
  );
}

/**
 * One Design's Material uses, ordered by role (main, secondary, other), then
 * Material name. The names come from one Material name read — deleted entries
 * included, so a use written before a Material was removed keeps its name.
 * A write passes the read it already made, so a write reads names once.
 */
export function listMaterialUses(
  database: Database,
  designId: string,
  names: ReadonlyMap<string, string> = readMaterialNames(database),
): MaterialUse[] {
  const rows = database.db
    .select({
      id: designMaterials.id,
      designId: designMaterials.designId,
      materialId: designMaterials.materialId,
      colour: designMaterials.colour,
      role: designMaterials.role,
      createdAt: designMaterials.createdAt,
    })
    .from(designMaterials)
    .where(eq(designMaterials.designId, designId))
    .all();

  return rows
    .map((row) => ({
      ...row,
      materialName: names.get(row.materialId) ?? row.materialId,
    }))
    .sort(compareMaterialUses);
}
