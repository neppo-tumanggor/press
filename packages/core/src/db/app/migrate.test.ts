import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { getTableConfig as getPg, integer as pgInteger, pgTable } from "drizzle-orm/pg-core";
import { getTableConfig as getSqlite, integer, sqliteTable } from "drizzle-orm/sqlite-core";
import { Effect } from "effect";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { outbox as pgOutbox } from "../data/tables.pg.ts";
import { outbox as sqliteOutbox } from "../data/tables.sqlite.ts";
import type { Migration } from "../domain/migrations.ts";
import { MIGRATIONS } from "../migrations/migrations.generated.ts";
import { TARGETS, type Target } from "../testing/targets.ts";
import { type Database, openDatabase } from "./database.ts";

const migration = (name: string, ...statements: string[]): Migration => ({
  name,
  hash: statements.join(";"),
  statements,
});

const parents = migration("0000_parents", "CREATE TABLE parents (id integer PRIMARY KEY)");
const children = migration(
  "0001_children",
  "CREATE TABLE children (id integer PRIMARY KEY, " +
    "parent integer NOT NULL REFERENCES parents (id) ON DELETE CASCADE)",
  "INSERT INTO parents VALUES (1)",
  "INSERT INTO children VALUES (1, 1)",
);
const childrenTable = sqliteTable("children", {
  id: integer("id").primaryKey(),
  parent: integer("parent").notNull(),
});
const pgChildren = pgTable("children", {
  id: pgInteger("id").primaryKey(),
  parent: pgInteger("parent").notNull(),
});
const dialectChildren = (dialect: string): typeof childrenTable =>
  dialect === "sqlite" ? childrenTable : (pgChildren as unknown as typeof childrenTable);
const broken = migration("0002_broken", "CREATE TABLE extra (id integer)", "NOT SQL");

describe.each(TARGETS)("migrations on $name", ({ name, create }) => {
  let target: Target;
  beforeEach(async () => {
    target = await create();
  });
  afterEach(() => target.remove());

  const run = <A, E>(known: Migration[], use: (db: Database) => Effect.Effect<A, E>) =>
    Effect.runPromise(Effect.scoped(Effect.flatMap(openDatabase(target.config, known), use)));
  const migrate = (known: Migration[]) => run(known, (db) => db.migrate());
  const refuse = (known: Migration[]) => run(known, (db) => db.migrate().pipe(Effect.flip));
  /** Counts rows, and fails if the table does not exist. */
  const count = (table: string) =>
    target
      .sql(`CREATE TABLE probe AS SELECT count(*) AS n FROM ${table}`)
      .then(() => run([], (db) => db.read((q) => q.select({ n: sql<number>`n` }).from(sql`probe`))))
      .then(async ([row]) => {
        await target.sql("DROP TABLE probe");
        return Number(row?.n);
      });

  test("applies each migration once, in order, however often it is asked", async () => {
    const all = [parents, children];
    let applied = 0;
    for (let round = 0; round < 8; round++) {
      const length = Math.max(applied, Math.floor(Math.random() * (all.length + 1)));
      const known = all.slice(0, length);
      expect(await migrate(known)).toEqual(known.slice(applied).map((m) => m.name));
      applied = length;
      expect(await count("migrations")).toBe(applied);
    }
  });

  test("changes nothing when one of them fails, and names it", async () => {
    await migrate([parents]);
    const error = await refuse([parents, children, broken]);
    expect(error).toMatchObject({ _tag: "MigrationFailed", name: "0002_broken" });
    await expect(count("children")).rejects.toThrow();
    await expect(count("extra")).rejects.toThrow();
    expect(await count("migrations")).toBe(1);
  });

  test("applies each migration once when processes start at the same time", async () => {
    const script = new URL("../testing/migrator.ts", import.meta.url).pathname;
    const args = [JSON.stringify(target.config), JSON.stringify([parents, children])];
    const outputs = await Promise.all(
      Array.from({ length: 4 }, async () => {
        const child = Bun.spawn([process.execPath, script, ...args], {
          stdout: "pipe",
          stderr: "inherit",
        });
        const output = await new Response(child.stdout).text();
        expect(await child.exited).toBe(0);
        return JSON.parse(output) as string[];
      }),
    );
    expect(outputs.flat().sort()).toEqual([parents.name, children.name]);
  });

  test("does not touch a database that a newer version has changed", async () => {
    await migrate([parents, children]);
    const later = migration("0005_other", "CREATE TABLE other (id integer)");
    expect(await refuse([parents, later])).toMatchObject({
      _tag: "DatabaseTooNew",
      names: [children.name],
    });
    await expect(count("other")).rejects.toThrow();
  });

  test("refuses a migration that was edited after it was applied", async () => {
    await migrate([parents]);
    const edited = { ...parents, hash: "edited" };
    expect(await refuse([edited, children])).toMatchObject({
      _tag: "MigrationChanged",
      name: parents.name,
    });
    await expect(count("children")).rejects.toThrow();
  });

  test("fails a migration that would leave a link pointing nowhere", async () => {
    await migrate([parents, children]);
    const orphan = migration("0002_orphan", "INSERT INTO children VALUES (2, 99)");
    expect(await refuse([parents, children, orphan])).toMatchObject({ _tag: "MigrationFailed" });
    expect(await count("children")).toBe(1);
  });

  test.runIf(name === "sqlite")(
    "keeps the child rows while a parent table is rebuilt",
    async () => {
      await migrate([parents, children]);
      const rebuild = migration(
        "0002_rebuild",
        "PRAGMA foreign_keys=OFF",
        "CREATE TABLE new_parents (id integer PRIMARY KEY, title text)",
        "INSERT INTO new_parents (id) SELECT id FROM parents",
        "DROP TABLE parents",
        "ALTER TABLE new_parents RENAME TO parents",
        "PRAGMA foreign_keys=ON",
      );
      await migrate([parents, children, rebuild]);
      expect(await count("children")).toBe(1);
    },
  );

  test("refuses a migration that would commit by itself, before running any of it", async () => {
    for (const statements of [
      ["CREATE TABLE a (id integer); COMMIT; CREATE TABLE b (id integer)"],
      ["CREATE TABLE a (id integer)", "-- note\nEND"],
    ]) {
      const error = await refuse([parents, migration("0001_commits", ...statements)]);
      expect(error).toMatchObject({ _tag: "MigrationFailed", code: "TRANSACTION_STATEMENT" });
      await expect(count("parents")).rejects.toThrow();
    }
  });

  test("checks links again for commands after migrating", async () => {
    const [error, rows] = await run([parents, children], (db) =>
      Effect.gen(function* () {
        yield* db.migrate();
        const items = dialectChildren(db.dialect);
        const error = yield* db
          .transaction((tx) => tx.query((q) => q.insert(items).values({ id: 2, parent: 99 })))
          .pipe(Effect.flip);
        return [error, yield* db.read((q) => q.select().from(items).limit(5))] as const;
      }),
    );
    expect(error).toMatchObject({ _tag: "ConstraintViolation", kind: "foreign_key" });
    expect(rows).toHaveLength(1);
  });

  test("does not migrate from inside a transaction", async () => {
    const error = await run([parents], (db) =>
      db.transaction(() => db.migrate()).pipe(Effect.flip),
    );
    expect(error).toMatchObject({ _tag: "NestedTransaction" });
  });

  test.runIf(name === "postgres")(
    "keeps deferred links deferred for later migrations",
    async () => {
      const link = migration(
        "0001_link",
        "CREATE TABLE later (id integer PRIMARY KEY, " +
          "parent integer REFERENCES parents (id) DEFERRABLE INITIALLY DEFERRED)",
      );
      const fill = migration(
        "0002_fill",
        "INSERT INTO later VALUES (1, 7)",
        "INSERT INTO parents VALUES (7)",
      );
      expect(await migrate([parents, link, fill])).toHaveLength(3);
      const orphan = migration("0003_orphan", "INSERT INTO later VALUES (2, 99)");
      expect(await refuse([parents, link, fill, orphan])).toMatchObject({
        _tag: "MigrationFailed",
        name: "0003_orphan",
      });
    },
  );

  test("applies the stored migrations of Press", async () => {
    const stored = MIGRATIONS[name];
    expect(await migrate(stored)).toEqual(stored.map((m) => m.name));
    expect(await count("outbox")).toBe(0);
  });

  // The check in CI compares the tables with drizzle-kit's notes, not with the SQL itself.
  test("builds the columns that the tables describe", async () => {
    await migrate(MIGRATIONS[name]);
    const tables = name === "sqlite" ? [getSqlite(sqliteOutbox)] : [getPg(pgOutbox)];
    for (const { name: table, columns } of tables) {
      const wanted = columns.map((c) => `${c.name} ${c.notNull}`).sort();
      expect((await target.columns(table)).sort()).toEqual(wanted);
    }
  });
});

test("carries the migrations inside a packed program", { timeout: 60_000 }, async () => {
  const folder = await mkdtemp(join(tmpdir(), "press-packed-"));
  const program = join(folder, "migrate");
  const entry = new URL("../testing/packaged.ts", import.meta.url).pathname;
  const build = Bun.spawnSync([
    process.execPath,
    "build",
    "--compile",
    entry,
    "--outfile",
    program,
  ]);
  expect(build.exitCode).toBe(0);
  // Run where there is no project file at all.
  const result = Bun.spawnSync([program], { cwd: folder, env: {} });
  expect(result.stderr.toString()).toBe("");
  expect(JSON.parse(result.stdout.toString())).toEqual(MIGRATIONS.sqlite.map((m) => m.name));
  await rm(folder, { recursive: true });
});
