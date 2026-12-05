import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import {
  categories,
  collections,
  designs,
  designMaterials,
  images,
  materials,
  type Database,
  type DesignStatus,
  type ImageKind,
  type LiveReadTable,
} from "@/features/database";
import { createTempDatabase } from "@/features/database/testing";
import { expectLiveReadReruns } from "@/features/database/testing-live";
import { changeStatus, writeDesign } from "@/features/designs";
import { createStoredDesign } from "@/features/designs/testing";
import { writeImages, type ImageStore } from "@/features/images";
import { createTempImageStore } from "@/features/images/testing";
import { listLibraryDesigns } from "@/features/library";
import { createStoredMaterial } from "@/features/materials/testing";
import { createStoredCategory, createStoredCollection } from "@/features/taxonomy/testing";
import { DEFAULT_LIBRARY_FILTER, type LibraryFilter } from "../lib/filter";
import { catalogHasDesigns, libraryDesignsRead } from "../lib/query";

let database: ReturnType<typeof createTempDatabase>["database"];
let dispose: () => void;
let sourceDirectory: string;
let store: ImageStore;
let disposeStore: () => void;

beforeEach(() => {
  ({ database, dispose } = createTempDatabase());
  sourceDirectory = mkdtempSync(join(tmpdir(), "jbdc-library-images-"));
  ({ store, dispose: disposeStore } = createTempImageStore());
});

afterEach(() => {
  dispose();
  disposeStore();
  rmSync(sourceDirectory, { recursive: true, force: true });
});

/** A filter that changes one facet of the default. */
function filter(changes: Partial<LibraryFilter>): LibraryFilter {
  return { ...DEFAULT_LIBRARY_FILTER, ...changes };
}

/** The names the read returns, in its order. */
function names(changes: Partial<LibraryFilter> = {}): string[] {
  return listLibraryDesigns(database, filter(changes)).map((design) => design.name);
}

/** Creates a Design and moves it to `status`, so both the row and its search text exist. */
function designWithStatus(name: string, status: DesignStatus, now: number): string {
  const design = createStoredDesign(database, { name }, now - 1);

  if (status !== "concept") {
    changeStatus(
      database,
      design.id,
      status === "rejected"
        ? { status, reason: "Too costly", potentialImprovements: null }
        : { status },
      now,
    );
  }

  return design.id;
}

/** Adds one Material use, which rebuilds the Design's search text. */
function useMaterial(designId: string, materialId: string, colour: string, now: number) {
  writeDesign(
    database,
    designId,
    { uses: [{ kind: "add", input: { materialId, colour, role: "main" } }] },
    now,
  );
}

describe("the Library read's live declarations", () => {
  test("keeps its declared default and matches the direct read", () => {
    const read = libraryDesignsRead();

    expect(read.empty).toEqual({ designs: [], catalogHasDesigns: false });
    expect(read.read(database)).toEqual({
      designs: listLibraryDesigns(database),
      catalogHasDesigns: catalogHasDesigns(database),
    });
  });

  test("re-runs when any table it reads changes", async () => {
    const sourcePath = join(sourceDirectory, "sketch.jpg");

    writeFileSync(sourcePath, "sketch bytes");

    const writes = new Map<LiveReadTable, (db: Database) => void | Promise<void>>([
      [
        designs,
        (db) => {
          createStoredDesign(db, { name: "Wool coat" });
        },
      ],
      [
        designMaterials,
        (db) => {
          const design = createStoredDesign(db, { name: "Wool coat" }, 100);
          const wool = createStoredMaterial(db, { name: "Wool" }, 200);

          useMaterial(design.id, wool.id, "Oyster", 300);
        },
      ],
      [
        images,
        async (db) => {
          const design = createStoredDesign(db, { name: "Wool coat" }, 100);

          await writeImages(
            db,
            store,
            design.id,
            { kind: "attach", images: [{ sourcePath, kind: "sketch" }] },
            200,
          );
        },
      ],
      [
        categories,
        (db) => {
          createStoredCategory(db, { name: "Knitwear" });
        },
      ],
      [
        collections,
        (db) => {
          createStoredCollection(db, { name: "Spring 2027", year: 2027 });
        },
      ],
    ]);

    for (const [table, write] of writes) {
      await expectLiveReadReruns(libraryDesignsRead(), table, database, write);
    }
  });
});

describe("the Library read's Statuses", () => {
  test("returns only live Designs", () => {
    designWithStatus("Concept", "concept", 10);
    designWithStatus("Rejected", "rejected", 20);

    const removed = designWithStatus("Trashed", "approved", 30);

    database.db.update(designs).set({ deletedAt: 40 }).where(eq(designs.id, removed)).run();

    expect(names({ statuses: ["concept", "rejected", "approved"] })).toEqual([
      "Rejected",
      "Concept",
    ]);
  });

  test("defaults to the four active Statuses", () => {
    const statuses: DesignStatus[] = [
      "concept",
      "in_development",
      "approved",
      "produced",
      "rejected",
    ];

    statuses.forEach((status, index) => designWithStatus(status, status, (index + 1) * 10));

    expect(
      listLibraryDesigns(database)
        .map((design) => design.status)
        .sort(),
    ).toEqual(["approved", "concept", "in_development", "produced"]);
  });

  test("returns no Designs for an empty Status set", () => {
    designWithStatus("Concept", "concept", 10);

    expect(names({ statuses: [] })).toEqual([]);
  });

  test("includes Rejected Designs when Rejected is selected", () => {
    designWithStatus("Concept", "concept", 10);
    designWithStatus("Rejected", "rejected", 20);

    expect(names({ statuses: ["rejected"] })).toEqual(["Rejected"]);
  });
});

describe("the Library read's text", () => {
  test("matches a name substring, ignoring case and surrounding whitespace", () => {
    createStoredDesign(database, { name: "Silk slip dress" }, 10);
    createStoredDesign(database, { name: "Wool coat" }, 20);

    expect(names({ text: "  SILK  " })).toEqual(["Silk slip dress"]);
  });

  test("matches a description substring", () => {
    createStoredDesign(database, { name: "Dress", description: "Bias cut with a cowl neck" }, 10);
    createStoredDesign(database, { name: "Coat", description: "Double breasted" }, 20);

    expect(names({ text: "cowl" })).toEqual(["Dress"]);
  });

  test("matches a Specification substring", () => {
    createStoredDesign(
      database,
      { name: "Dress", garmentDetails: "Hand-finished hem", constructionNotes: "French seams" },
      10,
    );
    createStoredDesign(database, { name: "Coat" }, 20);

    expect(names({ text: "hand-finished" })).toEqual(["Dress"]);
    expect(names({ text: "french seams" })).toEqual(["Dress"]);
  });

  test("matches a Creative direction substring", () => {
    createStoredDesign(database, { name: "Dress", mood: "Quiet storm", concept: "Weathering" }, 10);
    createStoredDesign(database, { name: "Coat", palette: "Ochre" }, 20);

    expect(names({ text: "quiet storm" })).toEqual(["Dress"]);
    expect(names({ text: "weathering" })).toEqual(["Dress"]);
  });

  test("matches a Category name", () => {
    const knitwear = createStoredCategory(database, { name: "Knitwear" }, 1);

    createStoredDesign(database, { name: "Dress", categoryId: knitwear.id }, 10);
    createStoredDesign(database, { name: "Coat" }, 20);

    expect(names({ text: "knitwear" })).toEqual(["Dress"]);
  });

  test("matches a Collection name", () => {
    const spring = createStoredCollection(database, { name: "Spring", year: 2027 }, 1);

    createStoredDesign(database, { name: "Dress", collectionId: spring.id }, 10);
    createStoredDesign(database, { name: "Coat" }, 20);

    expect(names({ text: "spring" })).toEqual(["Dress"]);
  });

  test("matches a Material name and a Material colour", () => {
    const silk = createStoredMaterial(database, { name: "Silk crêpe" }, 1);
    const design = createStoredDesign(database, { name: "Dress" }, 10);

    useMaterial(design.id, silk.id, "Oyster", 20);
    createStoredDesign(database, { name: "Coat" }, 30);

    expect(names({ text: "crêpe" })).toEqual(["Dress"]);
    expect(names({ text: "oyster" })).toEqual(["Dress"]);
  });

  test("a later write decides what finds a Design by its name and its fields", () => {
    const design = createStoredDesign(
      database,
      {
        name: "Silk slip dress",
        description: "Bias cut",
        silhouette: "A-line",
        mood: "Quiet storm",
      },
      10,
    );

    expect(names({ text: "silk slip" })).toEqual(["Silk slip dress"]);
    expect(names({ text: "a-line" })).toEqual(["Silk slip dress"]);
    expect(names({ text: "quiet storm" })).toEqual(["Silk slip dress"]);

    writeDesign(
      database,
      design.id,
      {
        fields: {
          name: "Wool coat",
          description: "Heavy twill",
          silhouette: "Straight",
          mood: "Weathering",
        },
      },
      20,
    );

    expect(names({ text: "silk slip" })).toEqual([]);
    expect(names({ text: "a-line" })).toEqual([]);
    expect(names({ text: "quiet storm" })).toEqual([]);
    expect(names({ text: "wool coat" })).toEqual(["Wool coat"]);
    expect(names({ text: "heavy twill" })).toEqual(["Wool coat"]);
    expect(names({ text: "straight" })).toEqual(["Wool coat"]);
    expect(names({ text: "weathering" })).toEqual(["Wool coat"]);
  });

  test("a later write adds the Material and Collection names that find a Design", () => {
    const spring = createStoredCollection(database, { name: "Spring", year: 2027 }, 1);
    const silk = createStoredMaterial(database, { name: "Silk crêpe" }, 2);
    const design = createStoredDesign(database, { name: "Dress" }, 10);

    expect(names({ text: "crêpe" })).toEqual([]);
    expect(names({ text: "ivory" })).toEqual([]);
    expect(names({ text: "spring" })).toEqual([]);

    writeDesign(
      database,
      design.id,
      {
        fields: { collectionId: spring.id },
        uses: [{ kind: "add", input: { materialId: silk.id, colour: "Ivory", role: "main" } }],
      },
      20,
    );

    expect(names({ text: "crêpe" })).toEqual(["Dress"]);
    expect(names({ text: "ivory" })).toEqual(["Dress"]);
    expect(names({ text: "spring" })).toEqual(["Dress"]);
  });

  test("a Collection's year matches no Design", () => {
    const spring = createStoredCollection(database, { name: "Spring", year: 2027 }, 1);

    createStoredDesign(database, { name: "Silk dress", collectionId: spring.id }, 10);

    expect(names({ text: "spring" })).toEqual(["Silk dress"]);
    expect(names({ text: "2027" })).toEqual([]);
  });

  test("a removed Material's name still finds the Designs that use it", () => {
    const wool = createStoredMaterial(database, { name: "Wool" }, 1);
    const design = createStoredDesign(database, { name: "Coat" }, 10);

    useMaterial(design.id, wool.id, "Charcoal", 20);
    database.db.update(materials).set({ deletedAt: 30 }).where(eq(materials.id, wool.id)).run();

    // A later write rebuilds the text and must keep the old Material name.
    writeDesign(database, design.id, { fields: { description: "Heavy twill" } }, 40);

    expect(names({ text: "wool" })).toEqual(["Coat"]);
    expect(names({ text: "charcoal" })).toEqual(["Coat"]);
  });

  test("treats a percent sign as a literal character", () => {
    createStoredDesign(database, { name: "Dress", description: "50% wool" }, 10);
    createStoredDesign(database, { name: "Coat", description: "Linen" }, 20);

    expect(names({ text: "%" })).toEqual(["Dress"]);
  });

  test("treats an underscore as a literal character", () => {
    createStoredDesign(database, { name: "Dress", description: "silk_crepe" }, 10);
    createStoredDesign(database, { name: "Coat", description: "silk crepe" }, 20);

    expect(names({ text: "_" })).toEqual(["Dress"]);
  });

  test("an empty text adds no predicate", () => {
    createStoredDesign(database, { name: "Dress" }, 10);
    createStoredDesign(database, { name: "Coat" }, 20);

    expect(names({ text: "   " })).toEqual(["Coat", "Dress"]);
  });
});

describe("the Library read's facets", () => {
  test("the Collection filter returns only the chosen Collections", () => {
    const spring = createStoredCollection(database, { name: "Spring" }, 1);
    const autumn = createStoredCollection(database, { name: "Autumn" }, 2);

    createStoredDesign(database, { name: "Spring dress", collectionId: spring.id }, 10);
    createStoredDesign(database, { name: "Autumn coat", collectionId: autumn.id }, 20);
    createStoredDesign(database, { name: "Unfiled skirt" }, 30);

    expect(names({ collectionIds: [spring.id, autumn.id] })).toEqual([
      "Autumn coat",
      "Spring dress",
    ]);
    expect(names({ collectionIds: [spring.id] })).toEqual(["Spring dress"]);
  });

  test("the Material filter returns only Designs using a chosen Material", () => {
    const silk = createStoredMaterial(database, { name: "Silk" }, 1);
    const wool = createStoredMaterial(database, { name: "Wool" }, 2);
    const silkDress = createStoredDesign(database, { name: "Silk dress" }, 10);
    const woolCoat = createStoredDesign(database, { name: "Wool coat" }, 20);
    const both = createStoredDesign(database, { name: "Silk-wool jacket" }, 30);

    useMaterial(silkDress.id, silk.id, "Ivory", 11);
    useMaterial(woolCoat.id, wool.id, "Charcoal", 21);
    useMaterial(both.id, silk.id, "Oyster", 31);
    useMaterial(both.id, wool.id, "Oatmeal", 32);

    expect(names({ materialIds: [silk.id] })).toEqual(["Silk-wool jacket", "Silk dress"]);
    expect(names({ materialIds: [wool.id] })).toEqual(["Silk-wool jacket", "Wool coat"]);
  });

  test("the facets and the text combine with AND", () => {
    const spring = createStoredCollection(database, { name: "Spring" }, 1);
    const silk = createStoredMaterial(database, { name: "Silk" }, 2);
    const wool = createStoredMaterial(database, { name: "Wool" }, 3);
    const matching = createStoredDesign(
      database,
      { name: "Silk dress", collectionId: spring.id },
      10,
    );
    const wrongText = createStoredDesign(
      database,
      { name: "Silk coat", collectionId: spring.id },
      20,
    );
    const wrongStatus = createStoredDesign(
      database,
      { name: "Silk dress rejected", collectionId: spring.id },
      30,
    );
    const wrongCollection = createStoredDesign(database, { name: "Silk dress unfiled" }, 40);
    const wrongMaterial = createStoredDesign(
      database,
      { name: "Silk dress wool", collectionId: spring.id },
      50,
    );

    useMaterial(matching.id, silk.id, "Ivory", 11);
    useMaterial(wrongText.id, silk.id, "Ivory", 21);
    useMaterial(wrongStatus.id, silk.id, "Ivory", 31);
    useMaterial(wrongCollection.id, silk.id, "Ivory", 41);
    useMaterial(wrongMaterial.id, wool.id, "Oatmeal", 51);
    changeStatus(
      database,
      wrongStatus.id,
      { status: "rejected", reason: null, potentialImprovements: null },
      32,
    );

    // No text: the Status, Collection, and Material facets still AND.
    expect(
      names({
        statuses: ["concept"],
        collectionIds: [spring.id],
        materialIds: [silk.id],
      }),
    ).toEqual(["Silk coat", "Silk dress"]);

    // The text is one more AND over the facets.
    expect(
      names({
        text: "dress",
        statuses: ["concept"],
        collectionIds: [spring.id],
        materialIds: [silk.id],
      }),
    ).toEqual(["Silk dress"]);
  });
});

describe("the Library read's rows", () => {
  test("orders Designs most recently updated first", () => {
    createStoredDesign(database, { name: "Oldest" }, 10);
    createStoredDesign(database, { name: "Newest" }, 30);
    createStoredDesign(database, { name: "Middle" }, 20);

    expect(names()).toEqual(["Newest", "Middle", "Oldest"]);
  });

  test("carries the Category and the Collection", () => {
    const category = createStoredCategory(database, { name: "Knitwear" }, 1);
    const collection = createStoredCollection(database, { name: "Spring 2027", year: 2027 }, 2);

    createStoredDesign(
      database,
      { name: "In a collection", categoryId: category.id, collectionId: collection.id },
      10,
    );
    createStoredDesign(database, { name: "Bare design" }, 20);

    const [bare, inCollection] = listLibraryDesigns(database, DEFAULT_LIBRARY_FILTER);

    expect(bare).toMatchObject({ name: "Bare design", category: null, collection: null });
    expect(inCollection).toMatchObject({
      name: "In a collection",
      category: "Knitwear",
      collection: "Spring 2027 (2027)",
    });
  });

  test("carries each Design's derived Cover, and none for an image-less Design", async () => {
    const covered = createStoredDesign(database, { name: "Covered" }, 10);

    createStoredDesign(database, { name: "Bare" }, 20);

    await attachImage(covered.id, "sketch", "sketch.jpg", "sketch bytes", 100);
    await attachImage(covered.id, "final", "final-old.jpg", "old final bytes", 200);
    await attachImage(covered.id, "final", "final-new.jpg", "new final bytes", 300);

    const byName = new Map(
      listLibraryDesigns(database).map((design) => [design.name, design] as const),
    );
    const newestFinal = createHash("sha256").update("new final bytes").digest("hex");

    expect(byName.get("Bare")?.cover).toBeNull();
    expect(byName.get("Covered")?.cover).toMatchObject({
      designId: covered.id,
      kind: "final",
      contentHash: newestFinal,
    });
  });

  test("reports whether the catalog holds a live Design", () => {
    expect(catalogHasDesigns(database)).toBe(false);

    const trashed = createStoredDesign(database, { name: "Trashed" }, 10);

    database.db.update(designs).set({ deletedAt: 20 }).where(eq(designs.id, trashed.id)).run();

    expect(catalogHasDesigns(database)).toBe(false);

    const rejected = createStoredDesign(database, { name: "Rejected" }, 30);

    changeStatus(
      database,
      rejected.id,
      { status: "rejected", reason: null, potentialImprovements: null },
      40,
    );

    expect(catalogHasDesigns(database)).toBe(true);
    expect(listLibraryDesigns(database)).toEqual([]);
  });
});

/** Writes one image through the real images write path. */
async function attachImage(
  designId: string,
  kind: ImageKind,
  name: string,
  bytes: string,
  now: number,
) {
  const sourcePath = join(sourceDirectory, name);

  writeFileSync(sourcePath, bytes);
  await writeImages(
    database,
    store,
    designId,
    { kind: "attach", images: [{ sourcePath, kind }] },
    now,
  );
}
