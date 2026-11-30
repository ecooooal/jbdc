import { eq } from "drizzle-orm";
import { materials, type Database, type LiveReadTable } from "@/features/database";
import { createTempDatabase } from "@/features/database/testing";
import { expectLiveReadReruns } from "@/features/database/testing-live";
import { createMaterial, readMaterialNames } from "@/features/materials";
import { createStoredMaterial } from "@/features/materials/testing";
import { listMaterials, MATERIAL_NAME_MAX_LENGTH, materialsRead } from "../lib/records";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("the Materials live read", () => {
  let database: ReturnType<typeof createTempDatabase>["database"];
  let dispose: () => void;

  beforeEach(() => {
    ({ database, dispose } = createTempDatabase());
  });

  afterEach(() => {
    dispose();
  });

  test("keeps its declared default and matches the direct read", () => {
    createMaterial(database, { name: "Silk crêpe" });

    expect(materialsRead.empty).toEqual({ materials: [] });
    expect(materialsRead.read(database)).toEqual({ materials: listMaterials(database) });
  });

  test("re-runs when the Material list changes", async () => {
    const writes = new Map<LiveReadTable, (db: Database) => void>([
      [materials, (db) => createStoredMaterial(db, { name: "Silk crêpe" })],
    ]);

    for (const [table, write] of writes) {
      await expectLiveReadReruns(materialsRead, table, database, write);
    }
  });
});

describe("material records", () => {
  let database: ReturnType<typeof createTempDatabase>["database"];
  let dispose: () => void;

  beforeEach(() => {
    ({ database, dispose } = createTempDatabase());
  });

  afterEach(() => {
    dispose();
  });

  test("starts empty: Materials have no seed", () => {
    expect(listMaterials(database)).toEqual([]);
  });

  test("an accepted name answers stored with the trimmed Material it wrote", () => {
    const result = createMaterial(database, { name: "  Silk crêpe  " });

    expect(result).toMatchObject({ kind: "stored" });

    if (result.kind !== "stored") throw new Error(result.message);

    const material = result.material;

    expect(material.name).toBe("Silk crêpe");
    expect(material.id).toMatch(UUID_V4);
    expect(listMaterials(database)).toEqual([material]);
  });

  test("lists Materials alphabetically", () => {
    createStoredMaterial(database, { name: "Linen" });
    createStoredMaterial(database, { name: "Cotton poplin" });

    expect(listMaterials(database).map((material) => material.name)).toEqual([
      "Cotton poplin",
      "Linen",
    ]);
  });

  test("refuses a blank name without writing", () => {
    const blank = { kind: "refused", field: "name", message: "A material needs a name." };

    expect(createMaterial(database, { name: "" })).toEqual(blank);
    expect(createMaterial(database, { name: " \n\t " })).toEqual(blank);

    expect(listMaterials(database)).toEqual([]);
  });

  test("refuses an exact duplicate name without writing", () => {
    createStoredMaterial(database, { name: "Silk crêpe" });

    expect(createMaterial(database, { name: "  Silk crêpe  " })).toEqual({
      kind: "refused",
      field: "name",
      message: "That material is already in the list.",
    });
    expect(listMaterials(database)).toHaveLength(1);
  });

  test("refuses a name longer than the limit and accepts the boundary", () => {
    expect(createMaterial(database, { name: "a".repeat(MATERIAL_NAME_MAX_LENGTH + 1) })).toEqual({
      kind: "refused",
      field: "name",
      message: `A material name can be at most ${MATERIAL_NAME_MAX_LENGTH} characters.`,
    });
    expect(listMaterials(database)).toEqual([]);

    const boundary = createStoredMaterial(database, {
      name: "a".repeat(MATERIAL_NAME_MAX_LENGTH),
    });

    expect(boundary.name).toHaveLength(MATERIAL_NAME_MAX_LENGTH);
  });

  test("a soft-deleted Material leaves the picker but keeps its name for an old use", () => {
    const material = createStoredMaterial(database, { name: "Silk crêpe" });

    database.db.update(materials).set({ deletedAt: 10 }).where(eq(materials.id, material.id)).run();

    expect(listMaterials(database)).toEqual([]);
    expect(readMaterialNames(database).get(material.id)).toBe("Silk crêpe");
  });

  test("a name removed from the list is restored rather than added twice", () => {
    const removed = createStoredMaterial(database, { name: "Silk crêpe" });
    database.db.update(materials).set({ deletedAt: 10 }).where(eq(materials.id, removed.id)).run();

    const result = createMaterial(database, { name: "Silk crêpe" });

    expect(result).toEqual({ kind: "stored", material: removed });
    expect(listMaterials(database)).toEqual([removed]);
    expect(readMaterialNames(database).size).toBe(1);
  });
});
