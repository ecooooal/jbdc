/**
 * Designs' part of the disposal protocol, driven through the package entry the
 * purge consumes: one Design's Material uses and row go, and every other
 * Design's stay.
 */
import { eq } from "drizzle-orm";
import { designMaterials, designs } from "@/features/database";
import { createTempDatabase } from "@/features/database/testing";
import { createDesign, forgetDesign, getDesign, writeDesign } from "@/features/designs";
import { createMaterial } from "@/features/materials";

/** Runs a seed create and returns its Design; a refusal fails the test. */
function createStoredDesign(...args: Parameters<typeof createDesign>) {
  const result = createDesign(...args);

  if (result.kind !== "stored") throw new Error(result.message);

  return result.design;
}

let database: ReturnType<typeof createTempDatabase>["database"];
let dispose: () => void;

beforeEach(() => {
  ({ database, dispose } = createTempDatabase());
});

afterEach(() => {
  dispose();
});

/** One Design with one Material use, as the Designs write stores them. */
function designWithUse(name: string, now: number) {
  const design = createStoredDesign(database, { name }, now);
  const wool = createMaterial(database, { name: `${name} wool` }, now);

  writeDesign(
    database,
    design.id,
    { uses: [{ kind: "add", input: { materialId: wool.id, colour: "Charcoal", role: "main" } }] },
    now + 1,
  );

  return design;
}

/** The Material uses Designs writes for one Design. */
function usesOf(designId: string) {
  return database.db
    .select()
    .from(designMaterials)
    .where(eq(designMaterials.designId, designId))
    .all();
}

describe("Designs forgetting one Design", () => {
  test("deletes the Design's Material uses", () => {
    const design = designWithUse("Wool coat", 10);

    expect(usesOf(design.id)).toHaveLength(1);

    database.transaction((tx) => forgetDesign(tx, design.id));

    expect(usesOf(design.id)).toEqual([]);
  });

  test("deletes the Design row", () => {
    const design = designWithUse("Wool coat", 10);

    database.transaction((tx) => forgetDesign(tx, design.id));

    expect(getDesign(database, design.id)).toBeNull();
    expect(
      database.db.select().from(designs).where(eq(designs.id, design.id)).get(),
    ).toBeUndefined();
  });

  test("leaves every other Design and its Material uses", () => {
    const design = designWithUse("Wool coat", 10);
    const other = designWithUse("Linen shirt", 20);

    database.transaction((tx) => forgetDesign(tx, design.id));

    expect(getDesign(database, other.id)).not.toBeNull();
    expect(usesOf(other.id)).toHaveLength(1);
  });
});
