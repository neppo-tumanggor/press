import { describe, expect, test } from "bun:test";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as fc from "fast-check";
import { addImage } from "../../db/content.ts";
import { image, job } from "../../db/schema.ts";
import { claimJob, completeJob, failJob, MAX_ATTEMPTS, recoverJobs } from "../../worker/queue.ts";
import { freshDatabase, tempDir } from "./helpers.ts";

const later = () => new Date(Date.now() + 60_000);

function setup(count = 1) {
  const dir = tempDir();
  const db = freshDatabase(dir);
  const source = join(dir, "a.png");
  writeFileSync(source, "not used by the queue");
  for (let i = 0; i < count; i++) addImage(db, dir, source);
  return { db, dir };
}

describe("queue", () => {
  // P4: however the background process dies, every job ends done or failed within 5 attempts.
  test("P4: any sequence of deaths, errors and successes ends every job", () => {
    const outcome = fc.constantFrom("die", "retry", "bad", "ok");
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 3 }),
        fc.array(outcome, { maxLength: 30 }),
        (count, outcomes) => {
          const { db, dir } = setup(count);
          let step = 0;
          recoverJobs(db);
          for (let next = claimJob(db, later()); next; next = claimJob(db, later())) {
            const result = outcomes[step++] ?? "die";
            if (result === "die") recoverJobs(db);
            else if (result === "ok") completeJob(db, next, { width: 1, height: 1 });
            else failJob(db, next, result, result === "bad");
          }
          for (const item of db.select().from(job).all()) {
            expect(["done", "failed"]).toContain(item.status);
            expect(item.attempts).toBeLessThanOrEqual(MAX_ATTEMPTS);
          }
          expect(
            db
              .select()
              .from(image)
              .all()
              .map((row) => row.status),
          ).not.toContain("pending");
          db.$client.close();
          rmSync(dir, { recursive: true, force: true });
        },
      ),
      { numRuns: 100 },
    );
  }, 60_000);

  test("a bad file fails at once and the next job still runs", () => {
    const { db } = setup(2);
    const first = claimJob(db);
    if (!first) throw new Error("no job");
    failJob(db, first, "bad file", true);
    const second = claimJob(db);
    expect(second?.id).not.toBe(first.id);
    expect(
      db
        .select()
        .from(job)
        .all()
        .map((row) => row.status)
        .sort(),
    ).toEqual(["failed", "running"]);
  });
});
