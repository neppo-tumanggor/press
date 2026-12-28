import { and, eq, inArray } from "drizzle-orm";
import { Effect } from "effect";
import { z } from "zod";
import {
  ConstraintViolation,
  DatabaseBusy,
  type DatabaseError,
  defineTables,
  newId,
  type Transaction,
} from "../../db/index.ts";
import { jobs as inPostgres } from "../data/tables.pg.ts";
import { jobs as inSqlite } from "../data/tables.sqlite.ts";
import { InvalidJob } from "../domain/errors.ts";

const tables = defineTables({ sqlite: { jobs: inSqlite }, pg: { jobs: inPostgres } });

const input = z.strictObject({
  type: z.string().min(1),
  payload: z.json(),
  dedupeKey: z.string().optional(),
  runAt: z.date().optional(),
});

export interface NewJob {
  type: string;
  payload: unknown;
  /** While another job with this key is queued or running, that job's id is returned. */
  dedupeKey?: string;
  /** The job is not run before this time. */
  runAt?: Date;
}

/**
 * Stores a job in the same transaction as the command that asked for it. A job that is not JSON
 * fails that command, so nothing is stored.
 */
export function enqueue(
  tx: Transaction,
  job: NewJob,
): Effect.Effect<string, InvalidJob | DatabaseError> {
  return Effect.gen(function* () {
    const parsed = input.safeParse(job);
    if (!parsed.success || job.dedupeKey === null) {
      return yield* Effect.fail(new InvalidJob({ reason: "shape" }));
    }
    // An empty key is not merged. JSON null is refused above.
    const dedupeKey = parsed.data.dedupeKey === "" ? undefined : parsed.data.dedupeKey;
    const jobs = tables(tx.dialect).jobs;
    const now = new Date();
    if (dedupeKey) {
      const active = yield* tx.query((q) =>
        q
          .select({ id: jobs.id })
          .from(jobs)
          .where(and(eq(jobs.dedupeKey, dedupeKey), inArray(jobs.status, ["pending", "running"])))
          .limit(1),
      );
      const existing = active[0];
      if (existing) return existing.id;
    }
    const id = newId();
    const inserted = yield* tx.query((q) =>
      q
        .insert(jobs)
        .values({
          id,
          type: parsed.data.type,
          status: "pending",
          payload: parsed.data.payload,
          attempts: 0,
          runAt: parsed.data.runAt ?? now,
          createdAt: now,
          dedupeKey: dedupeKey ?? null,
        })
        .onConflictDoNothing()
        .returning({ id: jobs.id }),
    );
    const stored = inserted[0];
    if (stored) return stored.id;
    if (!dedupeKey) return yield* Effect.fail(new ConstraintViolation({ kind: "unique" }));
    const again = yield* tx.query((q) =>
      q
        .select({ id: jobs.id })
        .from(jobs)
        .where(and(eq(jobs.dedupeKey, dedupeKey), inArray(jobs.status, ["pending", "running"])))
        .limit(1),
    );
    const winner = again[0];
    if (winner) return winner.id;
    // The winner finished between the conflict and this read, so the key is free again.
    const retryId = newId();
    const retried = yield* tx.query((q) =>
      q
        .insert(jobs)
        .values({
          id: retryId,
          type: parsed.data.type,
          status: "pending",
          payload: parsed.data.payload,
          attempts: 0,
          runAt: parsed.data.runAt ?? now,
          createdAt: now,
          dedupeKey,
        })
        .onConflictDoNothing()
        .returning({ id: jobs.id }),
    );
    const storedAgain = retried[0];
    if (storedAgain) return storedAgain.id;
    const last = yield* tx.query((q) =>
      q
        .select({ id: jobs.id })
        .from(jobs)
        .where(and(eq(jobs.dedupeKey, dedupeKey), inArray(jobs.status, ["pending", "running"])))
        .limit(1),
    );
    const late = last[0];
    if (!late) return yield* Effect.fail(new DatabaseBusy());
    return late.id;
  });
}
