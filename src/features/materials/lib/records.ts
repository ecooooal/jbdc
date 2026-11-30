import { asc, eq, isNull } from "drizzle-orm";
import type { Database } from "@/features/database";
import { declareLiveRead, materials } from "@/features/database";

/** A name is trimmed and must survive trimming; this is the only cap. */
export const MATERIAL_NAME_MAX_LENGTH = 120;

/** A Material as a picker needs it: enough to show and to select. */
export type Material = {
  id: string;
  name: string;
};

export type CreateMaterialInput = {
  name: string;
};

/**
 * The one answer a Material create gives: the row it stored, or the name rule
 * that refused it. It never throws for a refusal; a database failure still
 * throws.
 */
export type CreateMaterialResult =
  { kind: "stored"; material: Material } | { kind: "refused"; field: "name"; message: string };

/** The one name rule: a name is trimmed before it is judged. */
function materialNameProblem(name: string): "empty" | "too_long" | null {
  if (name.length === 0) return "empty";
  if (name.length > MATERIAL_NAME_MAX_LENGTH) return "too_long";

  return null;
}

/** The one sentence a refused name carries. */
function nameProblemMessage(problem: "empty" | "too_long"): string {
  return problem === "empty"
    ? "A material needs a name."
    : `A material name can be at most ${MATERIAL_NAME_MAX_LENGTH} characters.`;
}

/** The one sentence a live duplicate carries. */
const DUPLICATE_NAME_MESSAGE = "That material is already in the list.";

/**
 * The owner's Materials, alphabetical, without any she has removed. The live
 * hook uses this same builder, so a picker and a direct read never disagree.
 */
function materialsQuery(database: Database) {
  return database.db
    .select({ id: materials.id, name: materials.name })
    .from(materials)
    .where(isNull(materials.deletedAt))
    .orderBy(asc(materials.name));
}

/** Runs the Material list once. A screen uses the live hook instead. */
export function listMaterials(database: Database): Material[] {
  return materialsQuery(database).all();
}

/** The one row shape this live read produces, before the hook adds status. */
export type MaterialsRows = {
  materials: Material[];
};

/** The Materials read: the list, its row shape, and the table it watches. */
export const materialsRead = declareLiveRead<MaterialsRows>({
  tables: [materials],
  read: (database) => ({ materials: materialsQuery(database).all() }),
  empty: { materials: [] },
});

/**
 * Every Material name, **including soft-deleted rows**, so a use written
 * before a Material was removed keeps its name. The live picker uses
 * `materialsQuery`, which hides those rows.
 */
export function readMaterialNames(database: Database): ReadonlyMap<string, string> {
  const rows = database.db.select({ id: materials.id, name: materials.name }).from(materials).all();

  return new Map(rows.map((row) => [row.id, row.name]));
}

/**
 * Writes one Material and answers what it did: the row it stored, or the name
 * rule that refused it. The name is trimmed; an empty, over-long, or exact
 * duplicate name (case-sensitive) is refused before anything is written. A name
 * that belongs to a Material the owner removed restores that row rather than
 * inserting a second one, so a name is never held twice and an old use keeps
 * pointing at the same Material.
 */
export function createMaterial(
  database: Database,
  input: CreateMaterialInput,
  now: number = Date.now(),
): CreateMaterialResult {
  const name = input.name.trim();
  const problem = materialNameProblem(name);

  if (problem) {
    return { kind: "refused", field: "name", message: nameProblemMessage(problem) };
  }

  const rows = database.db
    .select({ id: materials.id, deletedAt: materials.deletedAt })
    .from(materials)
    .where(eq(materials.name, name))
    .all();

  if (rows.some((row) => row.deletedAt === null)) {
    return { kind: "refused", field: "name", message: DUPLICATE_NAME_MESSAGE };
  }

  const removed = rows[0];

  if (removed) {
    database.db
      .update(materials)
      .set({ deletedAt: null })
      .where(eq(materials.id, removed.id))
      .run();

    return { kind: "stored", material: { id: removed.id, name } };
  }

  const material: Material = { id: database.newId(), name };

  database.db
    .insert(materials)
    .values({ ...material, createdAt: now })
    .run();

  return { kind: "stored", material };
}
