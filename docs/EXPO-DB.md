# Expo database

`expo-sqlite` is the driver, drizzle is the query layer, and the app only ever
talks to the **Database port** in `src/features/database`.

## The port

Feature modules import `@/features/database` for the `Database` port, the schema
tables, and the status vocabulary. They never import `expo-sqlite` or
`better-sqlite3`.

| Entry | Who imports it | What it opens |
|---|---|---|
| `@/features/database` | every feature module | nothing; types and schema only |
| `@/features/database/events` | designs and History | nothing; the one append into `design_events` |
| `@/features/database/react` | the app root and screens | provider, `useDatabase()`, `useLiveRead` |
| `@/features/database/testing` | Jest suites only | better-sqlite3 on a temp file, synchronous `subscribe` |
| `@/features/database/testing-live` | Jest suites for declared reads | nothing; mounts a read in the provider seam |

The adapter opens a connection, applies migrations and the seed, and returns a
`DatabaseConnection`: the narrow `Database` plus `close`. `Database` is the one
query surface every feature takes — the raw drizzle handle (`database.db`), an
identity generator for new rows, and transactions. A transaction hands its body
that same `Database`, not a driver handle, so a read written against the port
answers inside and outside a transaction; a nested transaction is a savepoint,
and a body that throws rolls its own transaction back whole. The provider keeps
the connection's one `close` and hands screens the narrow `Database`, so no
screen can close the catalog. Feature reads and writes take the `Database` port
and run their drizzle queries through `database.db`; only the adapters know
which driver is underneath:

```ts
function addSilkSlip(database: Database) {
  const created = createDesign(database, { name: 'Silk slip dress' });
  if (created.kind !== "stored") throw new Error(created.message);
  const design = created.design;
  const rows = listLibraryDesigns(database);

  return { design, rows };
}
```

The provider opens the connection through `lib/expo-database.ts`, the app's
own adapter and the one module allowed to import `expo-sqlite`. That adapter
is private: it is not an entry, so nothing outside `database` imports it, and
it opens with change listeners so live reads can subscribe to table changes. A
feature declares each live read beside its query as one value — the query, the
row shape it produces, and every table it watches — then its hook
(`useLibraryDesigns`) hands that declaration to `useLiveRead`, re-exported by
`@/features/database/react`. The one hook owns database access, the
subscription and the status; a feature never imports a driver adapter. A live
read declares the tables it watches, joins included (ADR-0005), because
drizzle cannot derive them. Opening is synchronous because drizzle's
expo-sqlite driver is synchronous; that driver landed in drizzle-orm 1.0
(currently pinned to an RC), which is why the ORM version is exact rather than
a range.

## Migrations

Migrations are generated SQL, applied on every launch through drizzle's ledger
(`__drizzle_migrations`), so only migrations that have not run yet are applied.
The generated DDL is also rewritten to be idempotent (`CREATE TABLE IF NOT
EXISTS`, `CREATE INDEX IF NOT EXISTS`), so re-executing it is harmless.
`pnpm db:generate` does the rewrite for you.

Schema changes go through drizzle-kit:

```sh
pnpm db:generate    # writes src/features/database/migrations/<timestamp>_<name>/
```

Commit the generated folder, including `snapshot.json`. Never edit a migration
after it has shipped; generate a new one.

The seed lives in code (`lib/seed.ts`), runs after migrations, and inserts the
default Categories only when their `seed_key` is missing, so an owner rename
survives the next launch.

## Tests

Domain suites run the real modules against a real temporary SQLite file on a
Node test environment:

```ts
let database: Database;
let dispose: () => void;

beforeEach(() => {
  ({ database, dispose } = createTempDatabase());
});
afterEach(() => dispose());
```

No mocks, no in-memory fakes. Only the two thin driver adapters are untested.

Render tests keep the same real database. `createTempDatabase()` returns the
open connection, so a suite may close and reopen it like a relaunch;
`dispose()` closes it and removes the file. `DatabaseProvider` accepts
`database` and `subscribe` props: pass the connection's narrow `Database` and
the synchronous adapter from `createSyncSubscribe()`, then call `notify(table)`
after a write the read should observe. The provider stores a close only for the
connection it opens itself, so an injected database is never closed by it. The
app passes neither, so it still opens expo-sqlite and uses its change listener
filtered to its own file and the declared tables.

A feature test for a declared live read uses `expectLiveReadReruns` from
`@/features/database/testing-live`: the test performs a real write to the table,
and the harness mounts the declaration in that provider seam, sends that table's
change event, and fails unless the read ran again. The tables it loops over are
the test's own statement of what the read must declare, so a forgotten table
fails.

`jest.config.js` uses `testEnvironment: 'node'` and loads `jest.setup.js`.
Expo's preset installs lazy globals (`fetch`, `URL`, `structuredClone`) that
Jest 30 touches during teardown, where a lazy `require` is illegal. The setup
file resolves them eagerly; new suites inherit both settings and must not
remove them.

Run one suite with `pnpm test -- src/features/database` and the full gate with
`pnpm test`.

`migrations.test.ts` also checks the invariant the generator post-processor
relies on: every generated `CREATE` uses `IF NOT EXISTS`, re-applying each one
on an already-migrated database succeeds, and the bundled `migrations.js` lists
exactly the migration folders on disk. That fails if `drizzle-kit generate` is
run without `pnpm db:generate`.
