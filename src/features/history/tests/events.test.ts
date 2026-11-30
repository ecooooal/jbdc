import { eq } from "drizzle-orm";
import {
  categories,
  collections,
  designEvents,
  type Database,
  type LiveReadTable,
} from "@/features/database";
import { appendDesignEvent } from "@/features/database/events";
import { createTempDatabase } from "@/features/database/testing";
import { expectLiveReadReruns } from "@/features/database/testing-live";
import type { DesignFields, MaterialUse } from "@/features/designs";
import { createDesign, writeDesign } from "@/features/designs";
import { listDesignEvents, recordEdit, recordImageChange } from "@/features/history";
import { designEventCard } from "../lib/cards";
import { designHistoryRead, materialUseLines } from "../lib/events";
import { createMaterial } from "@/features/materials";
import { createCategory, createCollection, renameCategory } from "@/features/taxonomy";

/** Runs a seed create and returns its Design; a refusal fails the test. */
function createStoredDesign(...args: Parameters<typeof createDesign>) {
  const result = createDesign(...args);

  if (result.kind !== "stored") throw new Error(result.message);

  return result.design;
}

/** Seeds a recorded use through the visit's one write path. */
function addMaterialUse(
  database: ReturnType<typeof createTempDatabase>["database"],
  designId: string,
  input: { materialId: string; colour: string; role: "main" | "secondary" | "other" },
  now?: number,
): MaterialUse | null {
  const result = writeDesign(database, designId, { uses: [{ kind: "add", input }] }, now);

  if (result.kind !== "stored") return null;

  const outcome = result.outcomes[0];

  return outcome?.kind === "add" ? outcome.materialUse : null;
}

const BEFORE: DesignFields = {
  name: "Silk slip dress",
  description: "Bias cut",
  categoryId: "category-dress",
  collectionId: null,
  silhouette: null,
  neckline: null,
  sleeveType: null,
  garmentDetails: null,
  sizeRange: null,
  measurements: null,
  constructionNotes: null,
  concept: null,
  mood: null,
  inspiration: null,
  intendedFeeling: null,
  audience: null,
  styling: null,
  palette: null,
};

const WOOL_USE: MaterialUse = {
  id: "use-wool",
  designId: "design-silk-slip",
  materialId: "material-wool",
  materialName: "Wool",
  colour: "Charcoal",
  role: "main",
  createdAt: 10,
};

/** A Material use without what History never stores. */
function changeOf(materialUse: MaterialUse) {
  return {
    id: materialUse.id,
    materialId: materialUse.materialId,
    materialName: materialUse.materialName,
    colour: materialUse.colour,
    role: materialUse.role,
  };
}

describe("the History live read", () => {
  let database: ReturnType<typeof createTempDatabase>["database"];
  let dispose: () => void;

  beforeEach(() => {
    ({ database, dispose } = createTempDatabase());
  });

  afterEach(() => {
    dispose();
  });

  test("keeps its declared default and matches the direct read", () => {
    const declaration = designHistoryRead("design-silk-slip");

    expect(declaration.empty).toEqual({
      events: [],
      taxonomy: { categories: new Map(), collections: new Map() },
    });
    expect(declaration.read(database).events).toEqual(
      listDesignEvents(database, "design-silk-slip"),
    );
  });

  test("re-runs when any table it reads changes", async () => {
    const design = createStoredDesign(database, { name: "Silk slip dress" }, 10);
    const declaration = designHistoryRead(design.id);
    const writes = new Map<LiveReadTable, (db: Database) => void>([
      [
        designEvents,
        (db) =>
          recordEdit(
            db,
            design.id,
            { before: BEFORE, after: { ...BEFORE, name: "Wool coat" } },
            20,
          ),
      ],
      [categories, (db) => createCategory(db, { name: "Knitwear" })],
      [collections, (db) => createCollection(db, { name: "Spring 2027", year: 2027 })],
    ]);

    for (const [table, write] of writes) {
      await expectLiveReadReruns(declaration, table, database, write);
    }
  });

  test("a past card reads a renamed Category's new name from the name read", () => {
    const design = createStoredDesign(database, { name: "Silk slip dress" }, 10);
    const knitwear = createCategory(database, { name: "Knitwear" }, 15);
    const event = recordEdit(
      database,
      design.id,
      {
        before: { ...BEFORE, categoryId: null },
        after: { ...BEFORE, categoryId: knitwear.id },
      },
      20,
    );

    if (!event) throw new Error("the edit should be recorded");

    renameCategory(database, knitwear.id, { name: "Tailoring" });

    const { events, taxonomy } = designHistoryRead(design.id).read(database);

    expect(events).toEqual([event]);

    const card = designEventCard(events[0]!, taxonomy);

    if (!card) throw new Error("the edit should read as a card");

    expect(card.sections.flatMap((section) => section.lines).map((line) => line.text)).toContain(
      "Category: None → Tailoring",
    );
  });

  test("keeps the names of a Category and a Collection soft-deleted after an edit", () => {
    const design = createStoredDesign(database, { name: "Silk slip dress" }, 10);
    const dress = createCategory(database, { name: "Knitwear" }, 15);
    const spring = createCollection(database, { name: "Spring", year: 2027 }, 15);

    database.db.update(categories).set({ deletedAt: 20 }).where(eq(categories.id, dress.id)).run();
    database.db
      .update(collections)
      .set({ deletedAt: 20 })
      .where(eq(collections.id, spring.id))
      .run();

    const { taxonomy } = designHistoryRead(design.id).read(database);

    expect(taxonomy.categories.get(dress.id)).toBe("Knitwear");
    expect(taxonomy.collections.get(spring.id)).toEqual({
      id: spring.id,
      name: "Spring",
      year: 2027,
    });
  });
});

describe("materialUseLines", () => {
  test("an added use reads as its name, colour, role, and change", () => {
    expect(materialUseLines({ added: [changeOf(WOOL_USE)] })).toEqual([
      { key: `added:${WOOL_USE.id}`, text: "Wool (Charcoal, main) added" },
    ]);
  });

  test("a removed use reads as what was taken away", () => {
    expect(materialUseLines({ removed: [changeOf(WOOL_USE)] })).toEqual([
      { key: `removed:${WOOL_USE.id}`, text: "Wool (Charcoal, main) removed" },
    ]);
  });

  test("a corrected use reads from what it was to what it became", () => {
    const blackWool: MaterialUse = { ...WOOL_USE, colour: "Black", role: "secondary" };

    expect(
      materialUseLines({
        changed: [{ from: changeOf(WOOL_USE), to: changeOf(blackWool) }],
      }),
    ).toEqual([
      {
        key: `changed:${WOOL_USE.id}`,
        text: "Wool (Charcoal, main) changed to Wool (Black, secondary)",
      },
    ]);
  });
});

describe("recordEdit", () => {
  let database: ReturnType<typeof createTempDatabase>["database"];
  let dispose: () => void;

  beforeEach(() => {
    ({ database, dispose } = createTempDatabase());
  });

  afterEach(() => {
    dispose();
  });

  test("an edit visit appends one event whose diff reads as an object", () => {
    const design = createStoredDesign(database, { name: "Silk slip dress" }, 10);

    const event = recordEdit(
      database,
      design.id,
      {
        before: BEFORE,
        after: { ...BEFORE, name: "Wool coat", collectionId: "collection-spring" },
      },
      20,
    );

    expect(event).toMatchObject({
      designId: design.id,
      kind: "edit",
      reason: null,
      potentialImprovements: null,
      createdAt: 20,
    });
    expect(event?.diff).toEqual({
      name: { from: "Silk slip dress", to: "Wool coat" },
      collectionId: { from: null, to: "collection-spring" },
    });
    expect(listDesignEvents(database, design.id)).toEqual([event]);
  });

  test("one visit that changes fields and Material uses writes one Event carrying both", () => {
    const design = createStoredDesign(database, { name: "Silk slip dress" }, 10);
    const silk = createMaterial(database, { name: "Silk crêpe" });
    const ivory = addMaterialUse(
      database,
      design.id,
      { materialId: silk.id, colour: "Ivory", role: "main" },
      15,
    );

    if (!ivory) throw new Error("the Material use should have been written");

    const black = { ...ivory, colour: "Black" };

    const event = recordEdit(
      database,
      design.id,
      {
        before: BEFORE,
        after: { ...BEFORE, name: "Wool coat" },
        materialUses: { before: [ivory], after: [black] },
      },
      20,
    );

    expect(event?.diff).toEqual({
      name: { from: "Silk slip dress", to: "Wool coat" },
      materials: {
        changed: [{ from: changeOf(ivory), to: changeOf(black) }],
      },
    });
    expect(listDesignEvents(database, design.id)).toEqual([event]);
  });

  test("a visit that only adds a Material use still writes one event", () => {
    const design = createStoredDesign(database, { name: "Silk slip dress" }, 10);
    const wool = createMaterial(database, { name: "Wool" });
    const materialUse = addMaterialUse(
      database,
      design.id,
      { materialId: wool.id, colour: "Charcoal", role: "main" },
      20,
    );

    if (!materialUse) throw new Error("the Material use should have been written");

    const event = recordEdit(
      database,
      design.id,
      { before: BEFORE, after: BEFORE, materialUses: { before: [], after: [materialUse] } },
      30,
    );

    expect(event?.diff).toEqual({
      materials: {
        added: [
          {
            id: materialUse.id,
            materialId: wool.id,
            materialName: "Wool",
            colour: "Charcoal",
            role: "main",
          },
        ],
      },
    });
  });

  test("an Event written before the materials key still reads its Material use", () => {
    const design = createStoredDesign(database, { name: "Silk slip dress" }, 10);

    appendDesignEvent(database, {
      id: "event-old",
      designId: design.id,
      kind: "edit",
      reason: null,
      potentialImprovements: null,
      diff: {
        name: { from: "Silk slip dress", to: "Wool coat" },
        materialUses: { added: [changeOf(WOOL_USE)] },
      },
      createdAt: 20,
    });

    expect(listDesignEvents(database, design.id)[0].diff).toEqual({
      name: { from: "Silk slip dress", to: "Wool coat" },
      materials: { added: [changeOf(WOOL_USE)] },
    });
  });

  test("a visit that changed nothing writes no event", () => {
    const design = createStoredDesign(database, { name: "Silk slip dress" }, 10);

    expect(
      recordEdit(database, design.id, { before: BEFORE, after: { ...BEFORE } }, 20),
    ).toBeNull();
    expect(listDesignEvents(database, design.id)).toEqual([]);
  });

  test("an unchanged Material uses pair writes no event either", () => {
    const design = createStoredDesign(database, { name: "Silk slip dress" }, 10);

    expect(
      recordEdit(
        database,
        design.id,
        {
          before: BEFORE,
          after: { ...BEFORE },
          materialUses: { before: [WOOL_USE], after: [WOOL_USE] },
        },
        20,
      ),
    ).toBeNull();
    expect(listDesignEvents(database, design.id)).toEqual([]);
  });

  test("two visits are two events, both kept as written", () => {
    const design = createStoredDesign(database, { name: "Silk slip dress" }, 10);
    const renamed = { ...BEFORE, name: "Silk slip" };

    recordEdit(database, design.id, { before: BEFORE, after: renamed }, 20);
    recordEdit(
      database,
      design.id,
      { before: renamed, after: { ...renamed, description: "Heavy twill" } },
      30,
    );

    expect(listDesignEvents(database, design.id).map((event) => event.diff)).toEqual([
      { description: { from: "Bias cut", to: "Heavy twill" } },
      { name: { from: "Silk slip dress", to: "Silk slip" } },
    ]);
  });

  test("reads newest first", () => {
    const design = createStoredDesign(database, { name: "Silk slip dress" }, 10);
    const renamed = { ...BEFORE, name: "Silk slip" };

    recordEdit(database, design.id, { before: BEFORE, after: renamed }, 20);
    recordEdit(
      database,
      design.id,
      { before: renamed, after: { ...renamed, name: "Silk slip dress" } },
      30,
    );

    expect(listDesignEvents(database, design.id).map((event) => event.createdAt)).toEqual([30, 20]);
  });

  test("two events in the same millisecond read in the order they were written", () => {
    const design = createStoredDesign(database, { name: "Silk slip dress" }, 10);
    const renamed = { ...BEFORE, name: "Silk slip" };

    recordEdit(database, design.id, { before: BEFORE, after: renamed }, 20);
    recordEdit(
      database,
      design.id,
      { before: renamed, after: { ...renamed, name: "Silk slip dress" } },
      20,
    );

    expect(listDesignEvents(database, design.id).map((event) => event.diff)).toEqual([
      { name: { from: "Silk slip", to: "Silk slip dress" } },
      { name: { from: "Silk slip dress", to: "Silk slip" } },
    ]);
  });

  test("events of one design are kept apart from another design", () => {
    const first = createStoredDesign(database, { name: "Silk slip dress" }, 10);
    const second = createStoredDesign(database, { name: "Wool coat" }, 10);

    recordEdit(database, first.id, { before: BEFORE, after: { ...BEFORE, name: "Silk slip" } }, 20);

    expect(listDesignEvents(database, second.id)).toEqual([]);
  });
});

describe("recordImageChange", () => {
  let database: ReturnType<typeof createTempDatabase>["database"];
  let dispose: () => void;

  beforeEach(() => {
    ({ database, dispose } = createTempDatabase());
  });

  afterEach(() => {
    dispose();
  });

  test("keeps its own record of each whole image row it is handed", () => {
    const design = createStoredDesign(database, { name: "Silk slip dress" }, 10);
    const image = {
      id: "image-1",
      designId: design.id,
      contentHash: "hash-1",
      extension: "jpg",
      kind: "sketch" as const,
      createdAt: 1000,
    };

    const event = recordImageChange(database, {
      id: "event-image",
      designId: design.id,
      changes: {
        attached: [image],
        reclassified: [{ from: image, to: { ...image, kind: "final" } }],
      },
      createdAt: 2000,
    });

    expect(event).toMatchObject({ id: "event-image", kind: "image_change" });
    expect(listDesignEvents(database, design.id)).toEqual([
      expect.objectContaining({
        id: "event-image",
        kind: "image_change",
        diff: {
          images: {
            attached: [{ id: "image-1", contentHash: "hash-1", extension: "jpg", kind: "sketch" }],
            reclassified: [
              {
                from: { id: "image-1", contentHash: "hash-1", extension: "jpg", kind: "sketch" },
                to: { id: "image-1", contentHash: "hash-1", extension: "jpg", kind: "final" },
              },
            ],
          },
        },
      }),
    ]);
  });
});
