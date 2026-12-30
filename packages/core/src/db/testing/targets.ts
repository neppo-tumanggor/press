// The databases that the integration tests run against. Not part of the product.
import { Database as Sqlite } from "bun:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Effect, type Scope } from "effect";
import pg from "pg";
import { type Database, openDatabase } from "../app/database.ts";
import type { DatabaseConfig } from "../domain/config.ts";

const POSTGRES = process.env.PRESS_TEST_POSTGRES_URL;

// GitHub must test both. Elsewhere vitest.config.ts says what did not run.
if (!POSTGRES && process.env.CI) {
  throw new Error("PRESS_TEST_POSTGRES_URL is required in CI");
}

export interface Target {
  config: DatabaseConfig;
  /** Runs SQL on a connection of its own, to prepare tables. */
  sql(statement: string): Promise<void>;
  /** Each column of a table as "name true", where true means that it must have a value. */
  columns(table: string): Promise<string[]>;
  /** Reads rows with a constant statement. Tests use this to inspect stored values. */
  rows(statement: string): Promise<Record<string, unknown>[]>;
  remove(): Promise<void>;
}

async function sqliteTarget(): Promise<Target> {
  const dataDir = await mkdtemp(join(tmpdir(), "press-db-"));
  return {
    config: { dataDir, busyTimeoutMs: 5000 },
    async sql(statement) {
      const connection = new Sqlite(join(dataDir, "press.db"), { create: true });
      connection.run("PRAGMA busy_timeout = 5000");
      connection.run(statement);
      connection.close();
    },
    async columns(table) {
      const connection = new Sqlite(join(dataDir, "press.db"));
      const rows = connection.query<{ name: string; notnull: number }, []>(
        `SELECT name, "notnull" FROM pragma_table_info('${table}')`,
      );
      const columns = rows.all().map((row) => `${row.name} ${row.notnull === 1}`);
      connection.close();
      return columns;
    },
    async rows(statement) {
      const connection = new Sqlite(join(dataDir, "press.db"));
      const found = connection.query(statement).all() as Record<string, unknown>[];
      connection.close();
      return found;
    },
    async remove() {
      // Windows can keep SQLite file locks briefly after the connection closes.
      for (let attempt = 0; ; attempt++) {
        Bun.gc(true);
        try {
          await rm(dataDir, { recursive: true, force: true });
          return;
        } catch (error) {
          const code = (error as { code?: string }).code;
          if (code !== "EBUSY" || attempt >= 20) throw error;
          await Bun.sleep(25);
        }
      }
    },
  };
}

async function run(url: string, statement: string): Promise<unknown[]> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return (await client.query(statement)).rows;
  } finally {
    await client.end();
  }
}

/** Each test gets a database of its own. */
async function postgresTarget(admin: string): Promise<Target> {
  const name = `press_test_${crypto.randomUUID().replaceAll("-", "")}`;
  await run(admin, `CREATE DATABASE ${name}`);
  const columns = async (database: string, table: string): Promise<string[]> => {
    const rows = await run(
      database,
      "SELECT column_name AS name, is_nullable = 'NO' AS required " +
        `FROM information_schema.columns WHERE table_name = '${table}'`,
    );
    return (rows as { name: string; required: boolean }[]).map((r) => `${r.name} ${r.required}`);
  };
  const url = new URL(admin);
  url.pathname = `/${name}`;
  return {
    config: { dataDir: "data", url: url.href, busyTimeoutMs: 5000 },
    async sql(statement) {
      await run(url.href, statement);
    },
    columns: (table) => columns(url.href, table),
    rows: async (statement) => (await run(url.href, statement)) as Record<string, unknown>[],
    async remove() {
      await run(admin, `DROP DATABASE ${name} WITH (FORCE)`);
    },
  };
}

export const TARGETS: { name: "sqlite" | "postgres"; create: () => Promise<Target> }[] = [
  { name: "sqlite", create: sqliteTarget },
  ...(POSTGRES ? [{ name: "postgres" as const, create: () => postgresTarget(POSTGRES) }] : []),
];

export function withDatabase<A, E>(
  config: DatabaseConfig,
  use: (db: Database) => Effect.Effect<A, E, Scope.Scope>,
): Promise<A> {
  return Effect.runPromise(Effect.scoped(Effect.flatMap(openDatabase(config), use)));
}
