import { and, asc, eq, inArray, lte } from "drizzle-orm";
import { Effect } from "effect";
import { type Database, DatabaseBusy, type DatabaseError, defineTables } from "../../db/index.ts";
import { jobs as inPostgres } from "../data/tables.pg.ts";
import { jobs as inSqlite } from "../data/tables.sqlite.ts";

const tables = defineTables({ sqlite: { jobs: inSqlite }, pg: { jobs: inPostgres } });

export interface JobRow {
  id: string;
  type: string;
  payload: unknown;
  attempts: number;
  due: Date;
}

const rows = (db: Database) => tables(db.dialect).jobs;

export interface JobRecord {
  id: string;
  type: string;
  status: string;
  payload: unknown;
  attempts: number;
  runAt: Date;
  dedupeKey: string | null;
  lastError: string | null;
}

export function listJobs(db: Database, limit = 100): Effect.Effect<JobRecord[], DatabaseError> {
  return db.read((q) =>
    q
      .select({
        id: rows(db).id,
        type: rows(db).type,
        status: rows(db).status,
        payload: rows(db).payload,
        attempts: rows(db).attempts,
        runAt: rows(db).runAt,
        dedupeKey: rows(db).dedupeKey,
        lastError: rows(db).lastError,
      })
      .from(rows(db))
      .orderBy(asc(rows(db).createdAt), asc(rows(db).id))
      .limit(limit),
  );
}

export function recoverJobs(db: Database): Effect.Effect<void, DatabaseError> {
  return db.transaction((tx) =>
    tx.query((q) =>
      q
        .update(rows(db))
        .set({ status: "pending", lockedUntil: null })
        .where(eq(rows(db).status, "running")),
    ),
  );
}

export function nextJob(
  db: Database,
  types: readonly string[],
  now: Date,
): Effect.Effect<JobRow | undefined, DatabaseError> {
  if (types.length === 0) return Effect.succeed(undefined);
  return db
    .read((q) =>
      q
        .select()
        .from(rows(db))
        .where(
          and(
            eq(rows(db).status, "pending"),
            lte(rows(db).runAt, now),
            inArray(rows(db).type, [...types]),
          ),
        )
        .orderBy(asc(rows(db).runAt), asc(rows(db).id))
        .limit(1),
    )
    .pipe(
      Effect.map((found) => {
        const row = found[0];
        return row
          ? {
              id: row.id,
              type: row.type,
              payload: row.payload,
              attempts: row.attempts,
              due: row.runAt,
            }
          : undefined;
      }),
    );
}

export function claimJob(
  db: Database,
  id: string,
  lockedUntil: Date,
): Effect.Effect<boolean, DatabaseError> {
  return db
    .transaction((tx) =>
      tx.query((q) =>
        q
          .update(rows(db))
          .set({ status: "running", lockedUntil })
          .where(and(eq(rows(db).id, id), eq(rows(db).status, "pending")))
          .returning({ id: rows(db).id }),
      ),
    )
    .pipe(
      Effect.map((updated) => updated.length === 1),
      Effect.catchIf(
        (error) => error instanceof DatabaseBusy,
        () => Effect.succeed(false),
      ),
    );
}

export function finishJob(
  db: Database,
  id: string,
  patch: { status: "pending" | "done" | "failed"; attempts: number; lastError: string | null },
  now: Date,
): Effect.Effect<void, DatabaseError> {
  return db.transaction((tx) =>
    tx.query((q) =>
      q
        .update(rows(db))
        .set({
          status: patch.status,
          attempts: patch.attempts,
          lastError: patch.lastError,
          lockedUntil: null,
          // A retry is due now, so work that has waited longer stays ahead of it.
          ...(patch.status === "pending" ? { runAt: now } : {}),
        })
        .where(and(eq(rows(db).id, id), eq(rows(db).status, "running"))),
    ),
  );
}

export function releaseJob(db: Database, id: string): Effect.Effect<void, DatabaseError> {
  return db.transaction((tx) =>
    tx.query((q) =>
      q
        .update(rows(db))
        .set({ status: "pending", lockedUntil: null })
        .where(and(eq(rows(db).id, id), eq(rows(db).status, "running"))),
    ),
  );
}
