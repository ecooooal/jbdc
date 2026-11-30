/**
 * History's part of the disposal protocol, driven through the package entry the
 * purge consumes: one Design's Events go, and every other Design's stay.
 */
import { eq } from "drizzle-orm";
import { designEvents } from "@/features/database";
import { createTempDatabase } from "@/features/database/testing";
import { changeStatus, createDesign } from "@/features/designs";
import { forgetDesign, listDesignEvents } from "@/features/history";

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

/** One Design with two recorded Events, as Status moves append them. */
function designWithEvents(name: string, now: number) {
  const design = createStoredDesign(database, { name }, now);

  changeStatus(database, design.id, { status: "in_development" }, now + 1);
  changeStatus(database, design.id, { status: "approved" }, now + 2);

  return design;
}

/** Every stored Event row for one Design, as the table holds it. */
function storedEvents(designId: string) {
  return database.db.select().from(designEvents).where(eq(designEvents.designId, designId)).all();
}

describe("History forgetting one Design", () => {
  test("deletes the Design's Events", () => {
    const design = designWithEvents("Wool coat", 10);

    expect(storedEvents(design.id)).toHaveLength(2);

    database.transaction((tx) => forgetDesign(tx, design.id));

    expect(storedEvents(design.id)).toEqual([]);
    expect(listDesignEvents(database, design.id)).toEqual([]);
  });

  test("leaves every other Design's Events", () => {
    const design = designWithEvents("Wool coat", 10);
    const other = designWithEvents("Linen shirt", 20);
    const before = listDesignEvents(database, other.id);

    database.transaction((tx) => forgetDesign(tx, design.id));

    expect(listDesignEvents(database, other.id)).toEqual(before);
    expect(storedEvents(other.id)).toHaveLength(2);
  });
});
