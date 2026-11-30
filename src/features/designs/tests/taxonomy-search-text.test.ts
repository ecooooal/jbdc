import { eq } from "drizzle-orm";
import { designs, designEvents, type DesignStatus } from "@/features/database";
import { createTempDatabase } from "@/features/database/testing";
import { createDesign, getDesign, writeDesign } from "@/features/designs";
import { listLibraryDesigns } from "@/features/library";
import { createMaterial } from "@/features/materials";
import {
  createCategory,
  createCollection,
  renameCategory,
  renameCollection,
} from "@/features/taxonomy";
import { rebuildTaxonomySearchText } from "../lib/records";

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

/** The stored search text, the one column a Design read never returns. */
function searchTextOf(designId: string): string {
  return (
    database.db
      .select({ searchText: designs.searchText })
      .from(designs)
      .where(eq(designs.id, designId))
      .get()?.searchText ?? ""
  );
}

/** The Library names the submitted text finds under its default active Statuses. */
function namesFoundBy(text: string): string[] {
  const statuses: DesignStatus[] = ["concept", "in_development", "approved", "produced"];

  return listLibraryDesigns(database, { text, statuses, collectionIds: [], materialIds: [] }).map(
    (design) => design.name,
  );
}

describe("rebuilding search text after a taxonomy rename", () => {
  test("a renamed Category rebuilds its Design and moves nothing else", () => {
    const knitwear = createCategory(database, { name: "Knitwear" }, 1);
    const design = createStoredDesign(
      database,
      { name: "Silk slip dress", description: "Bias cut", categoryId: knitwear.id },
      10,
    );
    const before = getDesign(database, design.id);
    if (!before) throw new Error("the Design should be stored");

    renameCategory(database, knitwear.id, { name: "Tailoring" });

    expect(searchTextOf(design.id)).toBe("silk slip dress bias cut knitwear");

    expect(rebuildTaxonomySearchText(database, "category", knitwear.id)).toBe(1);

    expect(searchTextOf(design.id)).toBe("silk slip dress bias cut tailoring");
    expect(getDesign(database, design.id)).toEqual(before);
    expect(database.db.select().from(designEvents).all()).toEqual([]);
    expect(namesFoundBy("tailoring")).toEqual(["Silk slip dress"]);
    expect(namesFoundBy("knitwear")).toEqual([]);
  });

  test("a renamed Collection rebuilds from every current field and adds only its name", () => {
    const knitwear = createCategory(database, { name: "Knitwear" }, 1);
    const spring = createCollection(database, { name: "Spring", year: 2027 }, 2);
    const wool = createMaterial(database, { name: "Wool" }, 3);
    const design = createStoredDesign(
      database,
      {
        name: "Silk slip dress",
        description: "Bias cut",
        categoryId: knitwear.id,
        collectionId: spring.id,
      },
      10,
    );

    writeDesign(
      database,
      design.id,
      { uses: [{ kind: "add", input: { materialId: wool.id, colour: "Ivory", role: "main" } }] },
      20,
    );

    const before = getDesign(database, design.id);
    if (!before) throw new Error("the Design should be stored");

    renameCollection(database, spring.id, { name: "Autumn", year: 2028 });

    expect(rebuildTaxonomySearchText(database, "collection", spring.id)).toBe(1);

    expect(searchTextOf(design.id)).toBe("silk slip dress bias cut knitwear autumn wool ivory");
    expect(searchTextOf(design.id)).not.toContain("2028");
    expect(getDesign(database, design.id)).toEqual(before);
    expect(namesFoundBy("autumn")).toEqual(["Silk slip dress"]);
    expect(namesFoundBy("spring")).toEqual([]);
  });

  test("rebuilds only the Designs that use the entry", () => {
    const knitwear = createCategory(database, { name: "Knitwear" }, 1);
    const tailoring = createCategory(database, { name: "Tailoring" }, 2);
    const using = createStoredDesign(database, { name: "Ribbed top", categoryId: knitwear.id }, 10);
    const untouched = createStoredDesign(
      database,
      { name: "Wool coat", categoryId: tailoring.id },
      20,
    );
    const before = getDesign(database, untouched.id);
    if (!before) throw new Error("the Design should be stored");

    renameCategory(database, knitwear.id, { name: "Knit" });

    expect(rebuildTaxonomySearchText(database, "category", knitwear.id)).toBe(1);

    expect(searchTextOf(using.id)).toBe("ribbed top knit");
    expect(searchTextOf(untouched.id)).toBe("wool coat tailoring");
    expect(getDesign(database, untouched.id)).toEqual(before);
  });
});
