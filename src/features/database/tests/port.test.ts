import { designs, type Database } from "@/features/database";
import { createTempDatabase } from "@/features/database/testing";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

let database: Database;
let dispose: () => void;

beforeEach(() => {
  ({ database, dispose } = createTempDatabase());
});

afterEach(() => {
  dispose();
});

/** A read written against the port alone, so a transaction can hand it one. */
function designNames(database: Database): string[] {
  return database.db
    .select({ name: designs.name })
    .from(designs)
    .orderBy(designs.name)
    .all()
    .map((row) => row.name);
}

function insertDesign(database: Database, id: string, name: string, now: number): void {
  database.db
    .insert(designs)
    .values({
      id,
      name,
      status: "concept",
      searchText: name.toLowerCase(),
      createdAt: now,
      updatedAt: now,
    })
    .run();
}

test("a read written against the port answers the same inside and outside a transaction", () => {
  insertDesign(database, "design-outside", "Linen shirt", 1);

  const outside = designNames(database);
  const inside = database.transaction((tx) => designNames(tx));

  expect(outside).toEqual(["Linen shirt"]);
  expect(inside).toEqual(outside);
});

test("a transaction body makes ids through the port it was handed", () => {
  const id = database.transaction((tx) => {
    const id = tx.newId();
    insertDesign(tx, id, "Silk slip dress", 1);

    return id;
  });

  expect(id).toMatch(UUID_V4);
  expect(designNames(database)).toEqual(["Silk slip dress"]);
});

test("a nested transaction rolls back only its own writes", () => {
  database.transaction((tx) => {
    insertDesign(tx, tx.newId(), "Outer", 1);

    expect(() =>
      tx.transaction((nested) => {
        insertDesign(nested, nested.newId(), "Inner", 2);
        expect(designNames(nested)).toContain("Inner");
        throw new Error("abandon the savepoint");
      }),
    ).toThrow("abandon the savepoint");
  });

  expect(designNames(database)).toEqual(["Outer"]);
});

test("a thrown error rolls its transaction back whole", () => {
  expect(() =>
    database.transaction((tx) => {
      insertDesign(tx, tx.newId(), "Rolled back", 1);
      throw new Error("abandon the edit");
    }),
  ).toThrow("abandon the edit");

  expect(designNames(database)).toEqual([]);
});
