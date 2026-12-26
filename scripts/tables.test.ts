// Every module writes its tables for SQLite and for PostgreSQL. The two forms must agree.
import { join } from "node:path";
import { expect, test } from "vitest";
import { differences } from "../packages/core/src/db/testing/parity.ts";

const core = join(import.meta.dirname, "..", "packages", "core", "src");
const files = (name: string) => [...new Bun.Glob(`*/data/${name}`).scanSync(core)].sort();

test("every module has the same tables for both databases", async () => {
  const sqlite = files("tables.sqlite.ts");
  expect(sqlite.length).toBeGreaterThan(0);
  expect(files("tables.pg.ts")).toEqual(sqlite.map((file) => file.replace(".sqlite.", ".pg.")));
  for (const file of sqlite) {
    const inSqlite = await import(join(core, file));
    const inPostgres = await import(join(core, file.replace(".sqlite.", ".pg.")));
    expect(differences(inSqlite, inPostgres)).toEqual([]);
  }
});
