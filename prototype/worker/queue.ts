import { and, asc, eq, gte, lte } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { image, job } from "../db/schema.ts";

export const MAX_ATTEMPTS = 5;
const LOCK_MS = 2 * 60 * 1000;
const RETRY_MS = 5000;

export type Job = typeof job.$inferSelect;

function markFailed(db: Db, failed: Job, reason: string) {
  db.transaction((tx) => {
    tx.update(job).set({ status: "failed", lockedUntil: null }).where(eq(job.id, failed.id)).run();
    tx.update(image)
      .set({ status: "failed", error: reason })
      .where(eq(image.id, failed.payload))
      .run();
  });
}

/**
 * Run when the background process starts. There is only one of it, so a job still marked
 * as running belonged to a process that died.
 */
export function recoverJobs(db: Db) {
  const running = eq(job.status, "running");
  const exhausted = db
    .select()
    .from(job)
    .where(and(running, gte(job.attempts, MAX_ATTEMPTS)))
    .all();
  for (const item of exhausted) {
    markFailed(db, item, "The process stopped while working on this image too many times.");
  }
  db.update(job).set({ status: "pending", lockedUntil: null }).where(running).run();
}

/** Takes the oldest job that is due and counts the attempt before any work is done. */
export function claimJob(db: Db, now = new Date()): Job | undefined {
  return db.transaction(
    (tx) => {
      const next = tx
        .select()
        .from(job)
        .where(and(eq(job.status, "pending"), lte(job.runAfter, now.toISOString())))
        .orderBy(asc(job.runAfter))
        .limit(1)
        .get();
      if (!next) return undefined;
      const claimed = {
        status: "running" as const,
        attempts: next.attempts + 1,
        lockedUntil: new Date(now.getTime() + LOCK_MS).toISOString(),
      };
      tx.update(job).set(claimed).where(eq(job.id, next.id)).run();
      return { ...next, ...claimed };
    },
    { behavior: "immediate" },
  );
}

export function completeJob(db: Db, done: Job, size: { width: number; height: number }) {
  db.transaction((tx) => {
    tx.update(job).set({ status: "done", lockedUntil: null }).where(eq(job.id, done.id)).run();
    tx.update(image)
      .set({ ...size, status: "ready", error: null })
      .where(eq(image.id, done.payload))
      .run();
  });
}

/** A permanent error (bad or oversized file) is not retried. */
export function failJob(db: Db, failed: Job, reason: string, permanent: boolean, now = new Date()) {
  if (permanent || failed.attempts >= MAX_ATTEMPTS) {
    markFailed(db, failed, reason);
    return;
  }
  db.update(job)
    .set({
      status: "pending",
      lockedUntil: null,
      runAfter: new Date(now.getTime() + RETRY_MS).toISOString(),
    })
    .where(eq(job.id, failed.id))
    .run();
}
