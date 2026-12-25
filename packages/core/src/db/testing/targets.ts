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
    remove: () => rm(dataDir, { recursive: true, force: true }),
  };
}

async function run(url: string, statement: string): Promise<void> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(statement);
  } finally {
    await client.end();
  }
}

/** Each test gets a database of its own. */
async function postgresTarget(admin: string): Promise<Target> {
  const name = `press_test_${crypto.randomUUID().replaceAll("-", "")}`;
  await run(admin, `CREATE DATABASE ${name}`);
  const url = new URL(admin);
  url.pathname = `/${name}`;
  return {
    config: { dataDir: "data", url: url.href, busyTimeoutMs: 5000 },
    sql: (statement) => run(url.href, statement),
    remove: () => run(admin, `DROP DATABASE ${name} WITH (FORCE)`),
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
