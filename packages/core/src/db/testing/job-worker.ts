// Runs one job until a test kills it. The effect is a row in `applied`, so a second run does nothing.
import { Database as Sqlite } from "bun:sqlite";
import { join } from "node:path";
import { pgTable, text as pgText } from "drizzle-orm/pg-core";
import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { Duration, Effect } from "effect";
import pg from "pg";
import {
  enqueue,
  listJobs,
  processOnce,
  RetryableJobFailure,
  recover,
  registerJob,
} from "../../operations/index.ts";
import { openDatabase } from "../app/database.ts";
import type { Dialect } from "../data/driver.ts";
import type { DatabaseConfig } from "../domain/config.ts";
import { ConstraintViolation } from "../domain/errors.ts";

const appliedSqlite = sqliteTable("applied", { id: text("id").primaryKey() });
const appliedPostgres = pgTable("applied", { id: pgText("id").primaryKey() });
const appliedFor = (dialect: Dialect): typeof appliedSqlite =>
  dialect === "sqlite" ? appliedSqlite : (appliedPostgres as unknown as typeof appliedSqlite);
const callsSqlite = sqliteTable("calls", { id: text("id").notNull() });
const callsPostgres = pgTable("calls", { id: pgText("id").notNull() });
const callsFor = (dialect: Dialect): typeof callsSqlite =>
  dialect === "sqlite" ? callsSqlite : (callsPostgres as unknown as typeof callsSqlite);

const config = JSON.parse(process.argv[2] ?? "") as DatabaseConfig;
const mode = process.argv[3] ?? "";
const CREATE_APPLIED = "CREATE TABLE IF NOT EXISTS applied (id text PRIMARY KEY)";
const CREATE_CALLS = "CREATE TABLE IF NOT EXISTS calls (id text NOT NULL)";

async function ensureApplied(target: DatabaseConfig): Promise<void> {
  if (!target.url) {
    const db = new Sqlite(join(target.dataDir, "press.db"), { create: true });
    db.run(CREATE_APPLIED);
    db.run(CREATE_CALLS);
    db.close();
    return;
  }
  const client = new pg.Client({ connectionString: target.url });
  await client.connect();
  await client.query(CREATE_APPLIED);
  await client.query(CREATE_CALLS);
  await client.end();
}

async function count(target: DatabaseConfig, table: "applied" | "calls"): Promise<number> {
  if (!target.url) {
    const db = new Sqlite(join(target.dataDir, "press.db"));
    const row = db.query(`SELECT count(*) AS n FROM ${table}`).get() as { n: number };
    db.close();
    return Number(row.n);
  }
  const client = new pg.Client({ connectionString: target.url });
  await client.connect();
  const result = await client.query(`SELECT count(*)::int AS n FROM ${table}`);
  await client.end();
  return Number(result.rows[0]?.n ?? 0);
}

await ensureApplied(config);

await Effect.runPromise(
  Effect.scoped(
    Effect.gen(function* () {
      const db = yield* openDatabase(config);
      yield* db.migrate();
      const note = (id: string) =>
        Effect.gen(function* () {
          // A call is recorded even when the effect itself was already applied.
          yield* db.transaction((tx) =>
            tx.query((q) => q.insert(callsFor(db.dialect)).values({ id })),
          );
          yield* db
            .transaction((tx) => tx.query((q) => q.insert(appliedFor(db.dialect)).values({ id })))
            .pipe(
              Effect.catchIf(
                (error) => error instanceof ConstraintViolation,
                () => Effect.void,
              ),
            );
        }).pipe(Effect.mapError(() => new RetryableJobFailure({ code: "apply" })));
      registerJob("echo", {
        timeout: mode === "hold" ? Duration.seconds(30) : Duration.seconds(2),
        run: (item) =>
          Effect.gen(function* () {
            yield* note(item.id);
            if (mode === "hold") {
              process.stdout.write(`CLAIMED ${item.id}\n`);
              yield* Effect.sleep(60_000);
            }
          }),
      });
      if (mode === "resume") {
        yield* recover(db);
        for (let step = 0; step < 10; step++) {
          if (!(yield* processOnce(db))) break;
        }
        const jobs = yield* listJobs(db);
        const applied = yield* Effect.promise(() => count(config, "applied"));
        const calls = yield* Effect.promise(() => count(config, "calls"));
        process.stdout.write(`FINISHED ${JSON.stringify({ jobs, applied, calls })}\n`);
        return;
      }
      const id = yield* db.transaction((tx) => enqueue(tx, { type: "echo", payload: { n: 1 } }));
      if (mode === "store") {
        process.stdout.write(`STORED ${id}\n`);
        yield* Effect.never;
      }
      yield* processOnce(db);
      process.stdout.write(`DONE ${id}\n`);
      yield* Effect.never;
    }),
  ),
);
