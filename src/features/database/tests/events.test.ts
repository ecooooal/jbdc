import { designEvents, designs } from "@/features/database";
import { appendDesignEvent } from "@/features/database/events";
import { createTempDatabase } from "@/features/database/testing";

let database: ReturnType<typeof createTempDatabase>["database"];
let dispose: () => void;

beforeEach(() => {
  ({ database, dispose } = createTempDatabase());
});

afterEach(() => {
  dispose();
});

const DESIGN_ID = "design-silk-slip";

/** The Event table's one parent row, inserted raw so the append stands alone. */
function insertDesign(): void {
  database.db
    .insert(designs)
    .values({
      id: DESIGN_ID,
      name: "Silk slip dress",
      status: "concept",
      searchText: "silk slip dress",
      createdAt: 10,
      updatedAt: 10,
    })
    .run();
}

function storedEvents() {
  return database.db.select().from(designEvents).all();
}

describe("appendDesignEvent", () => {
  beforeEach(insertDesign);

  test("one call writes exactly one Event row", () => {
    appendDesignEvent(database.db, {
      id: "event-1",
      designId: DESIGN_ID,
      kind: "edit",
      createdAt: 20,
    });

    expect(storedEvents()).toHaveLength(1);
  });

  test("stores the diff it is handed as JSON text", () => {
    const diff = {
      name: { from: "Silk slip dress", to: "Wool coat" },
      materials: { added: [] },
    };

    appendDesignEvent(database.db, {
      id: "event-1",
      designId: DESIGN_ID,
      kind: "edit",
      diff,
      createdAt: 20,
    });

    expect(storedEvents()[0].diff).toBe(JSON.stringify(diff));
  });

  test("stores a null diff as SQL NULL", () => {
    appendDesignEvent(database.db, {
      id: "event-1",
      designId: DESIGN_ID,
      kind: "decision",
      reason: "The fabric cost too much",
      potentialImprovements: "Try the wool blend",
      diff: null,
      createdAt: 20,
    });

    expect(storedEvents()[0].diff).toBeNull();
  });

  test("stores every column it was handed", () => {
    const diff = { status: { from: "concept", to: "rejected" } };

    appendDesignEvent(database.db, {
      id: "event-decision",
      designId: DESIGN_ID,
      kind: "decision",
      reason: "The fabric cost too much",
      potentialImprovements: "Try the wool blend",
      diff,
      createdAt: 1234,
    });

    expect(storedEvents()[0]).toEqual({
      id: "event-decision",
      designId: DESIGN_ID,
      kind: "decision",
      reason: "The fabric cost too much",
      potentialImprovements: "Try the wool blend",
      diff: JSON.stringify(diff),
      createdAt: 1234,
    });
  });

  test("defaults an absent why and diff to SQL NULL", () => {
    appendDesignEvent(database.db, {
      id: "event-1",
      designId: DESIGN_ID,
      kind: "status_change",
      createdAt: 20,
    });

    expect(storedEvents()[0]).toMatchObject({
      reason: null,
      potentialImprovements: null,
      diff: null,
    });
  });
});
