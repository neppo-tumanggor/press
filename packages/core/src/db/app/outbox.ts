// Claiming and finishing outbox rows. The table stays in this module; other modules call these.
import { and, asc, eq, inArray, lte } from "drizzle-orm";
import { Effect } from "effect";
import { outbox as inPostgres } from "../data/tables.pg.ts";
import { outbox as inSqlite } from "../data/tables.sqlite.ts";
import { DatabaseBusy, type DatabaseError } from "../domain/errors.ts";
import type { Database, Transaction } from "./database.ts";
import { defineTables } from "./tables.ts";

const tables = defineTables({ sqlite: { outbox: inSqlite }, pg: { outbox: inPostgres } });

export interface OutboxItem {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  attempts: number;
  due: Date;
}

const rows = (db: Database) => tables(db.dialect).outbox;

/** A process that died left these running. They go back to the queue with the same attempt count. */
export function recoverOutbox(db: Database): Effect.Effect<void, DatabaseError> {
  return db.transaction((tx) =>
    tx.query((q) =>
      q
        .update(rows(db))
        .set({ status: "pending", lockedUntil: null })
        .where(eq(rows(db).status, "running")),
    ),
  );
}

/** The oldest queued event of a known type whose schedule has passed. */
export function nextOutbox(
  db: Database,
  types: readonly string[],
  now: Date,
): Effect.Effect<OutboxItem | undefined, DatabaseError> {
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

/** Claims one pending row. False means another worker took it, or the database was busy. */
export function claimOutbox(
  db: Database,
  id: string,
  lockedUntil: Date,
): Effect.Effect<boolean, DatabaseError> {
  return claim(db, id, lockedUntil);
}

export function finishOutbox(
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
          ...patch,
          lockedUntil: null,
          // A retry is due now, so work that has waited longer stays ahead of it.
          ...(patch.status === "pending" ? { runAt: now } : {}),
        })
        .where(and(eq(rows(db).id, id), eq(rows(db).status, "running"))),
    ),
  );
}

/** Events stored so far, oldest first. */
export function listOutbox(
  db: Database,
  limit = 100,
): Effect.Effect<
  {
    id: string;
    type: string;
    status: string;
    attempts: number;
    payload: Record<string, unknown>;
  }[],
  DatabaseError
> {
  return db.read((q) =>
    q
      .select({
        id: rows(db).id,
        type: rows(db).type,
        status: rows(db).status,
        attempts: rows(db).attempts,
        payload: rows(db).payload,
      })
      .from(rows(db))
      .orderBy(asc(rows(db).occurredAt), asc(rows(db).id))
      .limit(limit),
  );
}

/** Gives a running event back without counting an attempt. */
export function releaseOutbox(db: Database, id: string): Effect.Effect<void, DatabaseError> {
  return db.transaction((tx) => release(tx, db, id));
}

function claim(db: Database, id: string, lockedUntil: Date): Effect.Effect<boolean, DatabaseError> {
  const update = db.transaction((tx) =>
    tx.query((q) =>
      q
        .update(rows(db))
        .set({ status: "running", lockedUntil })
        .where(and(eq(rows(db).id, id), eq(rows(db).status, "pending")))
        .returning({ id: rows(db).id }),
    ),
  );
  return update.pipe(
    Effect.map((updated) => updated.length === 1),
    Effect.catchIf(
      (error) => error instanceof DatabaseBusy,
      () => Effect.succeed(false),
    ),
  );
}

function release(tx: Transaction, db: Database, id: string): Effect.Effect<void, DatabaseError> {
  return tx.query((q) =>
    q
      .update(rows(db))
      .set({ status: "pending", lockedUntil: null })
      .where(and(eq(rows(db).id, id), eq(rows(db).status, "running"))),
  );
}
