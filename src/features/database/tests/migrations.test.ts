import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq, sql } from "drizzle-orm";
import { categories, DESIGN_STATUSES, designs, IMAGE_KINDS, images } from "@/features/database";
import { createTempDatabase, openTestDatabase } from "@/features/database/testing";
import { deleteCategory } from "@/features/taxonomy";

describe("database migrations", () => {
  let database: ReturnType<typeof createTempDatabase>["database"];
  let dispose: () => void;

  beforeAll(() => {
    ({ database, dispose } = createTempDatabase());
  });

  afterAll(() => {
    dispose();
  });

  test("creates the catalog tables and indexes", () => {
    const objects = database.db.all<{ type: string; name: string }>(
      sql`select type, name from sqlite_master
          where type in ('table', 'index')
            and name not like 'sqlite_%'
            and name not like '__drizzle%'`,
    );

    expect(
      objects.filter((object) => object.type === "table").map((object) => object.name),
    ).toEqual(
      expect.arrayContaining([
        "categories",
        "collections",
        "design_events",
        "design_materials",
        "designs",
        "image_notes",
        "images",
        "materials",
        "settings",
      ]),
    );
    expect(
      objects.filter((object) => object.type === "index").map((object) => object.name),
    ).toEqual(
      expect.arrayContaining([
        "design_events_design_id_created_at_idx",
        "design_materials_design_id_idx",
        "design_materials_material_id_idx",
        "designs_collection_id_idx",
        "designs_status_idx",
        "image_notes_image_id_idx",
        "images_content_hash_idx",
        "images_design_id_idx",
      ]),
    );
  });

  test("stores the seven Specification fields on designs", () => {
    const columns = database.db
      .all<{ name: string }>(sql`pragma table_info(designs)`)
      .map((column) => column.name);

    expect(columns).toEqual(
      expect.arrayContaining([
        "silhouette",
        "neckline",
        "sleeve_type",
        "garment_details",
        "size_range",
        "measurements",
        "construction_notes",
      ]),
    );
  });

  test("stores the seven Creative direction fields on designs", () => {
    const columns = database.db
      .all<{ name: string }>(sql`pragma table_info(designs)`)
      .map((column) => column.name);

    expect(columns).toEqual(
      expect.arrayContaining([
        "concept",
        "mood",
        "inspiration",
        "intended_feeling",
        "audience",
        "styling",
        "palette",
      ]),
    );
  });

  test("accepts the full status vocabulary and rejects anything else", () => {
    for (const [index, status] of DESIGN_STATUSES.entries()) {
      expect(() =>
        database.db
          .insert(designs)
          .values({
            id: `status-${status}`,
            name: `A ${status} design`,
            status,
            searchText: status,
            createdAt: index,
            updatedAt: index,
          })
          .run(),
      ).not.toThrow();
    }

    expect(() =>
      database.db
        .insert(designs)
        .values({
          id: "status-prototype",
          name: "A prototype design",
          // `prototype` is an image kind, never a status.
          status: "prototype" as never,
          searchText: "prototype",
          createdAt: 0,
          updatedAt: 0,
        })
        .run(),
    ).toThrow();
  });

  test("accepts every image kind and rejects a kind outside the four", () => {
    database.db
      .insert(designs)
      .values({
        id: "images-design",
        name: "A design with images",
        status: "concept",
        searchText: "a design with images",
        createdAt: 0,
        updatedAt: 0,
      })
      .run();

    const columns = database.db
      .all<{ name: string }>(sql`pragma table_info(images)`)
      .map((column) => column.name);

    expect(columns).toEqual(
      expect.arrayContaining([
        "id",
        "design_id",
        "content_hash",
        "extension",
        "kind",
        "created_at",
      ]),
    );

    for (const [index, kind] of IMAGE_KINDS.entries()) {
      expect(() =>
        database.db
          .insert(images)
          .values({
            id: `image-${kind}`,
            designId: "images-design",
            contentHash: `hash-${kind}`,
            extension: "jpg",
            kind,
            createdAt: index,
          })
          .run(),
      ).not.toThrow();
    }

    expect(() =>
      database.db
        .insert(images)
        .values({
          id: "image-material",
          designId: "images-design",
          contentHash: "hash-material",
          extension: "jpg",
          // `material` is the Materials table's job, never an image kind.
          kind: "material" as never,
          createdAt: 0,
        })
        .run(),
    ).toThrow();
  });

  test("runs work in transactions and rolls back on failure", () => {
    const countDesigns = () =>
      database.db.get<{ count: number }>(sql`select count(*) as count from designs`)?.count ?? 0;
    const before = countDesigns();

    database.transaction((tx) => {
      tx.db
        .insert(designs)
        .values({
          id: "tx-commit",
          name: "Committed",
          status: "concept",
          searchText: "committed",
          createdAt: 0,
          updatedAt: 0,
        })
        .run();
    });

    expect(countDesigns()).toBe(before + 1);

    expect(() =>
      database.transaction((tx) => {
        tx.db
          .insert(designs)
          .values({
            id: "tx-rollback",
            name: "Rolled back",
            status: "concept",
            searchText: "rolled back",
            createdAt: 0,
            updatedAt: 0,
          })
          .run();
        throw new Error("abandon this edit");
      }),
    ).toThrow("abandon this edit");

    expect(countDesigns()).toBe(before + 1);
  });

  test("running the seed twice leaves one copy of each category and keeps a rename", () => {
    const directory = mkdtempSync(join(tmpdir(), "jbdc-relaunch-"));
    const file = join(directory, "jbdc.db");

    try {
      const first = openTestDatabase(file);
      expect(first.db.select().from(categories).all()).toHaveLength(7);

      first.db
        .update(categories)
        .set({ name: "Dresses" })
        .where(eq(categories.seedKey, "dress"))
        .run();
      first.close();

      // A relaunch: migrations and the seed run again on the same file.
      const second = openTestDatabase(file);
      const seeded = second.db.select().from(categories).all();
      second.close();

      expect(seeded).toHaveLength(7);
      expect(seeded.find((category) => category.seedKey === "dress")?.name).toBe("Dresses");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  test("a deleted seeded category stays deleted after a relaunch", () => {
    const directory = mkdtempSync(join(tmpdir(), "jbdc-seed-delete-"));
    const file = join(directory, "jbdc.db");

    try {
      const first = openTestDatabase(file);
      const dress = first.db.select().from(categories).where(eq(categories.seedKey, "dress")).get();
      if (!dress) throw new Error("the Dress seed should exist");

      deleteCategory(first, dress.id, 123);
      first.close();

      // A relaunch: migrations and the seed run again on the same file. The seed
      // guards on `seed_key` regardless of the deleted time, so it never
      // re-inserts the row the Owner removed.
      const second = openTestDatabase(file);
      const seeded = second.db
        .select()
        .from(categories)
        .where(eq(categories.seedKey, "dress"))
        .get();
      second.close();

      expect(seeded?.deletedAt).toBe(123);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  const migrationsDirectory = join(__dirname, "..", "migrations");
  const migrationFolders = readdirSync(migrationsDirectory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const migrationsOnDisk = migrationFolders.map(
    (folder) =>
      [folder, readFileSync(join(migrationsDirectory, folder, "migration.sql"), "utf8")] as const,
  );

  test("the bundled migration list matches the generated folders", () => {
    const bundle = readFileSync(join(migrationsDirectory, "migrations.js"), "utf8");
    const bundledFolders = Array.from(
      bundle.matchAll(/from\s+'\.\/([^/]+)\/migration\.sql'/g),
      (match) => match[1],
    ).sort();

    expect(bundledFolders).toEqual(migrationFolders);
  });

  test("every generated CREATE is idempotent and can be re-applied", () => {
    // `createTempDatabase()` has already applied the migrations once. Running
    // the generated DDL again proves the invariant `pnpm db:generate` creates:
    // a regeneration that bypasses the post-processor must fail here.
    for (const [name, migrationSql] of migrationsOnDisk) {
      for (const rawStatement of migrationSql.split("--> statement-breakpoint")) {
        const statement = rawStatement.trim();
        if (!/^create\s+(unique\s+)?(table|index)\s/i.test(statement)) continue;

        if (!/^create\s+(unique\s+)?(table|index)\s+if not exists\s/i.test(statement)) {
          throw new Error(
            `${name} is not idempotent. Generate migrations with \`pnpm db:generate\`: ${statement.slice(0, 120)}`,
          );
        }

        try {
          database.db.run(sql.raw(statement));
        } catch (error) {
          throw new Error(`${name}: re-applying generated DDL failed: ${(error as Error).message}`);
        }
      }
    }
  });
});
