import { Duration, Effect, Exit, Fiber, Latch } from "effect";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  enqueue,
  InvalidJob,
  listJobs,
  MAX_ATTEMPTS,
  PermanentJobFailure,
  processOnce,
  RetryableJobFailure,
  recover,
  registerEvent,
  registerJob,
  releaseHeld,
  resetHandlers,
  runWorker,
} from "../../operations/index.ts";
import { outbox as pgOutbox } from "../data/tables.pg.ts";
import { outbox as sqliteOutbox } from "../data/tables.sqlite.ts";
import { TARGETS, type Target, withDatabase } from "../testing/targets.ts";
import { type Database, openDatabase } from "./database.ts";
import { listOutbox } from "./outbox.ts";
import { publish } from "./publish.ts";
import { defineTables } from "./tables.ts";

const outboxTables = defineTables({
  sqlite: { outbox: sqliteOutbox },
  pg: { outbox: pgOutbox },
});

const JOB_COLUMNS = [
  "attempts true",
  "created_at true",
  "dedupe_key false",
  "id true",
  "last_error false",
  "locked_until false",
  "payload true",
  "run_at true",
  "status true",
  "type true",
];

describe.each(TARGETS)("queue on $name", ({ create }) => {
  let target: Target;
  const run = <A, E>(use: (db: Database) => Effect.Effect<A, E>) =>
    withDatabase(target.config, (db) => db.migrate().pipe(Effect.andThen(use(db))));

  beforeEach(async () => {
    resetHandlers();
    target = await create();
  });
  afterEach(() => target.remove());

  test("stores the jobs table and the outbox processing columns", async () => {
    await run(() => Effect.void);
    expect((await target.columns("jobs")).sort()).toEqual(JOB_COLUMNS);
    expect(await target.columns("outbox")).toEqual(
      expect.arrayContaining([
        "status true",
        "attempts true",
        "locked_until false",
        "last_error false",
        "run_at true",
      ]),
    );
  });

  test("stores a job with its command, and drops it when the command fails", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const failed = yield* db
          .transaction((tx) =>
            Effect.gen(function* () {
              yield* enqueue(tx, { type: "send", payload: { n: 1 } });
              return yield* Effect.fail("cancelled");
            }),
          )
          .pipe(Effect.exit);
        expect(Exit.isFailure(failed)).toBe(true);
        expect(yield* listJobs(db)).toEqual([]);

        const payload = { n: 1, items: ["a", null], ok: true };
        const id = yield* db.transaction((tx) => enqueue(tx, { type: "send", payload }));
        const [stored] = yield* listJobs(db);
        expect(stored).toMatchObject({ id, type: "send", status: "pending", payload, attempts: 0 });

        const bad = yield* db
          .transaction((tx) => enqueue(tx, { type: "send", payload: undefined }))
          .pipe(Effect.flip);
        expect(bad).toBeInstanceOf(InvalidJob);
        expect(yield* listJobs(db)).toHaveLength(1);
      }),
    );
  });

  test("waits for a future time and merges an active dedupe key", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const later = new Date(Date.now() + 60_000);
        let ran = 0;
        registerJob("send", {
          timeout: Duration.seconds(1),
          run: () =>
            Effect.sync(() => {
              ran += 1;
            }),
        });
        yield* db.transaction((tx) =>
          enqueue(tx, { type: "send", payload: { n: 1 }, runAt: later }),
        );
        expect(yield* processOnce(db)).toBe(false);
        expect(ran).toBe(0);
        expect(yield* processOnce(db, { now: () => later })).toBe(true);
        expect(ran).toBe(1);

        const first = yield* db.transaction((tx) =>
          enqueue(tx, { type: "send", payload: { n: 1 }, dedupeKey: "same" }),
        );
        const second = yield* db.transaction((tx) =>
          enqueue(tx, { type: "send", payload: { n: 2 }, dedupeKey: "same" }),
        );
        const third = yield* db.transaction((tx) =>
          enqueue(tx, { type: "send", payload: { n: 3 }, dedupeKey: "" }),
        );
        expect(second).toBe(first);
        expect(third).not.toBe(first);
        expect(yield* processOnce(db)).toBe(true);
        const again = yield* db.transaction((tx) =>
          enqueue(tx, { type: "send", payload: { n: 4 }, dedupeKey: "same" }),
        );
        expect(again).not.toBe(first);
        while (yield* processOnce(db)) {
          // Finish the jobs left from the merge checks before the failed-key check.
        }
        registerJob("gone", {
          timeout: Duration.seconds(1),
          run: () => Effect.fail(new PermanentJobFailure({ code: "gone" })),
        });
        const failed = yield* db.transaction((tx) =>
          enqueue(tx, { type: "gone", payload: 1, dedupeKey: "gone" }),
        );
        expect(yield* processOnce(db)).toBe(true);
        const afterFail = yield* db.transaction((tx) =>
          enqueue(tx, { type: "gone", payload: 2, dedupeKey: "gone" }),
        );
        expect(afterFail).not.toBe(failed);
        const empty = yield* listJobs(db);
        expect(empty.filter((job) => job.dedupeKey === "same")).toHaveLength(2);

        const [left, right] = yield* Effect.all(
          [
            db.transaction((tx) =>
              enqueue(tx, { type: "send", payload: { n: 5 }, dedupeKey: "pair" }),
            ),
            db.transaction((tx) =>
              enqueue(tx, { type: "send", payload: { n: 6 }, dedupeKey: "pair" }),
            ),
          ],
          { concurrency: 2 },
        );
        expect(left).toBe(right);
        expect((yield* listJobs(db)).filter((job) => job.dedupeKey === "pair")).toHaveLength(1);
      }),
    );
  });

  test("stores a new job when the same key finished during the command", async () => {
    if (!target.config.url) return;
    await run((db) =>
      Effect.scoped(
        Effect.gen(function* () {
          const other = yield* openDatabase(target.config);
          yield* other.migrate();
          registerJob("send", { timeout: Duration.seconds(1), run: () => Effect.void });
          const first = yield* db.transaction((tx) =>
            enqueue(tx, { type: "send", payload: { n: 1 }, dedupeKey: "K" }),
          );
          const second = yield* db.transaction((tx) =>
            Effect.gen(function* () {
              const events = outboxTables(tx.dialect).outbox;
              yield* tx.query((q) => q.select({ id: events.id }).from(events).limit(1));
              // A new run, so the worker is not treated as nested in this command.
              // A serialization retry can find the job already finished.
              yield* Effect.promise(() => Effect.runPromise(processOnce(other)));
              return yield* enqueue(tx, { type: "send", payload: { n: 2 }, dedupeKey: "K" });
            }),
          );
          expect(second).not.toBe(first);
          const stored = yield* listJobs(db);
          expect(stored.find((job) => job.id === first)).toMatchObject({ status: "done" });
          expect(stored.find((job) => job.id === second)).toMatchObject({
            status: "pending",
            payload: { n: 2 },
          });
        }),
      ),
    );
  });

  test("returns one id when two connections enqueue the same key", async () => {
    await run((db) =>
      Effect.scoped(
        Effect.gen(function* () {
          const other = yield* openDatabase(target.config);
          yield* other.migrate();
          for (let round = 0; round < 12; round++) {
            const key = `pair-${round}`;
            const [left, right] = yield* Effect.all(
              [
                db.transaction((tx) =>
                  enqueue(tx, { type: "send", payload: { round }, dedupeKey: key }),
                ),
                other.transaction((tx) =>
                  enqueue(tx, { type: "send", payload: { round }, dedupeKey: key }),
                ),
              ],
              { concurrency: 2 },
            );
            expect(left).toBe(right);
          }
          expect(
            (yield* listJobs(db)).filter((job) => job.dedupeKey?.startsWith("pair-")),
          ).toHaveLength(12);
        }),
      ),
    );
  });

  test("retries five times, fails a permanent error once, and logs only the id", async () => {
    const lines: string[] = [];
    const write = process.stdout.write;
    process.stdout.write = ((chunk: string | Uint8Array) => {
      lines.push(String(chunk));
      return true;
    }) as typeof process.stdout.write;
    try {
      await run((db) =>
        Effect.gen(function* () {
          registerJob("flaky", {
            timeout: Duration.seconds(1),
            run: () => Effect.fail(new RetryableJobFailure({ code: "later" })),
          });
          registerJob("bad", {
            timeout: Duration.seconds(1),
            run: () => Effect.fail(new PermanentJobFailure({ code: "bad-file" })),
          });
          const flaky = yield* db.transaction((tx) =>
            enqueue(tx, { type: "flaky", payload: { secret: "hunter2" } }),
          );
          const bad = yield* db.transaction((tx) =>
            enqueue(tx, { type: "bad", payload: { secret: "hunter2" }, runAt: new Date(1) }),
          );
          for (let step = 0; step < 8; step++) yield* processOnce(db);
          const jobs = yield* listJobs(db);
          const flakyJob = jobs.find((job) => job.id === flaky);
          const badJob = jobs.find((job) => job.id === bad);
          expect(flakyJob).toMatchObject({
            status: "failed",
            attempts: MAX_ATTEMPTS,
            lastError: "later",
          });
          expect(badJob).toMatchObject({ status: "failed", attempts: 1, lastError: "bad-file" });
          expect(yield* processOnce(db)).toBe(false);
          const logged = lines.filter((line) => line.includes(flaky) || line.includes(bad));
          expect(logged).toHaveLength(2);
          for (const line of logged) {
            const parsed = JSON.parse(line) as {
              level: string;
              jobId: string;
              type: string;
              attempts: number;
            };
            expect(parsed.level).toBe("error");
            expect(parsed).toEqual({
              level: "error",
              jobId: parsed.jobId,
              type: parsed.jobId === flaky ? "flaky" : "bad",
              attempts: parsed.jobId === flaky ? MAX_ATTEMPTS : 1,
            });
            expect(line).not.toContain("hunter2");
            expect(line).not.toContain("secret");
          }
        }),
      );
    } finally {
      process.stdout.write = write;
    }
  });

  test("times out, skips unknown types, and still finishes the jobs that succeed", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const seen: string[] = [];
        registerJob("slow", {
          timeout: Duration.millis(20),
          run: () => Effect.sleep(5_000),
        });
        registerJob("ok", {
          timeout: Duration.seconds(1),
          run: (item) =>
            Effect.sync(() => {
              seen.push(item.id);
            }),
        });
        const slow = yield* db.transaction((tx) =>
          enqueue(tx, { type: "slow", payload: 1, runAt: new Date(1) }),
        );
        const ok = yield* db.transaction((tx) => enqueue(tx, { type: "ok", payload: { n: 2 } }));
        const unknown = yield* db.transaction((tx) =>
          enqueue(tx, { type: "later", payload: { n: 3 } }),
        );
        for (let step = 0; step < MAX_ATTEMPTS + 2; step++) yield* processOnce(db);
        const jobs = yield* listJobs(db);
        expect(jobs.find((job) => job.id === slow)).toMatchObject({
          status: "failed",
          attempts: MAX_ATTEMPTS,
          lastError: "timeout",
        });
        expect(jobs.find((job) => job.id === ok)).toMatchObject({ status: "done" });
        expect(jobs.find((job) => job.id === unknown)).toMatchObject({
          status: "pending",
          attempts: 0,
        });
        expect(seen).toEqual([ok]);
      }),
    );
  });

  test("gives each job to one handler, and a repeated id applies once", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const applied = new Set<string>();
        let open = 0;
        let maxOpen = 0;
        registerJob("once", {
          timeout: Duration.seconds(2),
          run: (item) =>
            Effect.gen(function* () {
              open += 1;
              maxOpen = Math.max(maxOpen, open);
              yield* Effect.sleep(40);
              applied.add(item.id);
              open -= 1;
            }),
        });
        const only = yield* db.transaction((tx) => enqueue(tx, { type: "once", payload: 1 }));
        yield* Effect.all([processOnce(db), processOnce(db)], { concurrency: 2 });
        expect([...applied]).toEqual([only]);
        expect(maxOpen).toBe(1);
        yield* Effect.promise(() =>
          target.sql(
            `UPDATE jobs SET status = 'pending', locked_until = NULL WHERE id = '${only}'`,
          ),
        );
        expect(yield* processOnce(db)).toBe(true);
        expect([...applied]).toEqual([only]);
      }),
    );
  });

  test("returns a held job without counting an attempt when the worker stops", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const started = yield* Latch.make();
        registerJob("hold", {
          timeout: Duration.seconds(5),
          run: () => started.open.pipe(Effect.andThen(Effect.never)),
        });
        const id = yield* db.transaction((tx) => enqueue(tx, { type: "hold", payload: 1 }));
        const stop = new AbortController();
        const fiber = yield* runWorker(db, stop.signal).pipe(Effect.forkChild);
        yield* started.await;
        stop.abort();
        yield* Fiber.join(fiber);
        const [job] = yield* listJobs(db);
        expect(job).toMatchObject({ id, status: "pending", attempts: 0 });
      }),
    );
  });

  test("delivers an outbox event once, and again with the same id after a crash", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const seen: string[] = [];
        const applied = new Set<string>();
        registerEvent("PagePublished", {
          timeout: Duration.seconds(1),
          run: (item) =>
            Effect.sync(() => {
              seen.push(item.id);
              applied.add(item.id);
            }),
        });
        const lost = yield* db
          .transaction((tx) =>
            Effect.gen(function* () {
              yield* publish(tx, { type: "PagePublished", version: 1, payload: { pageId: "p" } });
              return yield* Effect.fail("no");
            }),
          )
          .pipe(Effect.exit);
        expect(Exit.isFailure(lost)).toBe(true);
        expect(yield* processOnce(db)).toBe(false);

        const id = yield* db.transaction((tx) =>
          publish(tx, { type: "PagePublished", version: 1, payload: { pageId: "p" } }),
        );
        expect(yield* processOnce(db, { now: () => new Date(0) })).toBe(false);
        expect(yield* processOnce(db)).toBe(true);
        expect(yield* processOnce(db)).toBe(false);
        expect(seen).toEqual([id]);
        const [done] = yield* listOutbox(db);
        expect(done).toMatchObject({ id, status: "done", attempts: 0 });

        yield* releaseHeld(db, { kind: "event", id });
        // release only touches running rows, so a finished event stays finished.
        expect((yield* listOutbox(db))[0]).toMatchObject({ status: "done" });

        const second = yield* db.transaction((tx) =>
          publish(tx, { type: "PagePublished", version: 1, payload: { pageId: "q" } }),
        );
        // The process died after the claim and before the event was marked done.
        yield* Effect.promise(() =>
          target.sql(`UPDATE outbox SET status = 'running' WHERE id = '${second}'`),
        );
        yield* recover(db);
        expect((yield* listOutbox(db)).find((row) => row.id === second)).toMatchObject({
          status: "pending",
          attempts: 0,
        });
        expect(yield* processOnce(db)).toBe(true);
        expect(seen.filter((value) => value === second)).toEqual([second]);
        expect(applied.has(second)).toBe(true);
      }),
    );
  });

  test("keeps every registered success and leaves unknown events queued", async () => {
    await run((db) =>
      Effect.gen(function* () {
        for (let round = 0; round < 12; round++) {
          const roll = round % 3;
          const type = roll === 0 ? "ok" : roll === 1 ? "bad" : "missing";
          yield* db.transaction((tx) => publish(tx, { type, version: 1, payload: { round } }));
        }
        const done = new Set<string>();
        registerEvent("ok", {
          timeout: Duration.seconds(1),
          run: (item) =>
            Effect.sync(() => {
              done.add(item.id);
            }),
        });
        registerEvent("bad", {
          timeout: Duration.seconds(1),
          run: () => Effect.fail(new PermanentJobFailure({ code: "no" })),
        });
        for (let step = 0; step < 20; step++) yield* processOnce(db);
        const rows = yield* listOutbox(db);
        expect(rows.filter((row) => row.type === "ok").every((row) => row.status === "done")).toBe(
          true,
        );
        expect(
          rows.filter((row) => row.type === "bad").every((row) => row.status === "failed"),
        ).toBe(true);
        expect(
          rows.filter((row) => row.type === "missing").every((row) => row.status === "pending"),
        ).toBe(true);
        expect(done.size).toBe(4);
        expect(rows.every((row) => row.attempts <= MAX_ATTEMPTS)).toBe(true);
      }),
    );
  });

  test("lets older waiting work run before a retried event", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const order: string[] = [];
        registerEvent("flaky", {
          timeout: Duration.seconds(1),
          run: () =>
            Effect.gen(function* () {
              order.push("event");
              if (order.filter((step) => step === "event").length === 1) {
                return yield* Effect.fail(new RetryableJobFailure({ code: "later" }));
              }
            }),
        });
        registerJob("ok", {
          timeout: Duration.seconds(1),
          run: () =>
            Effect.sync(() => {
              order.push("job");
            }),
        });
        const t0 = Date.now();
        yield* db.transaction((tx) =>
          publish(tx, { type: "flaky", version: 1, payload: { pageId: "p" } }),
        );
        yield* db.transaction((tx) =>
          enqueue(tx, { type: "ok", payload: 1, runAt: new Date(t0 + 200) }),
        );
        const clock = { current: t0 + 500, now: () => new Date(clock.current) };
        expect(yield* processOnce(db, clock)).toBe(true);
        clock.current = t0 + 600;
        expect(yield* processOnce(db, clock)).toBe(true);
        expect(order).toEqual(["event", "job"]);
      }),
    );
  });

  test("finishes a job after the database was busy", {
    timeout: 15_000,
  }, async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const db = yield* openDatabase({ ...target.config, busyTimeoutMs: 150 });
          yield* db.migrate();
          const started = yield* Latch.make();
          const go = yield* Latch.make();
          const free = yield* Latch.make();
          registerJob("hold-write", {
            timeout: Duration.seconds(2),
            run: () => started.open.pipe(Effect.andThen(go.await)),
          });
          yield* db.transaction((tx) => enqueue(tx, { type: "hold-write", payload: 1 }));
          const stop = new AbortController();
          const fiber = yield* runWorker(db, stop.signal).pipe(Effect.forkChild);
          yield* started.await;
          const writers = db.dialect === "sqlite" ? 1 : 4;
          const ready = yield* Latch.make();
          let opened = 0;
          const holders = yield* Effect.forEach(Array.from({ length: writers }), () =>
            db
              .transaction(() =>
                Effect.gen(function* () {
                  opened += 1;
                  if (opened === writers) yield* ready.open;
                  yield* free.await;
                }),
              )
              .pipe(Effect.forkChild),
          );
          yield* ready.await;
          yield* go.open;
          // Longer than busyTimeoutMs, so the finish write returns DatabaseBusy and is retried.
          yield* Effect.sleep(400);
          expect((yield* listJobs(db))[0]).toMatchObject({ status: "running", attempts: 0 });
          yield* free.open;
          yield* Effect.forEach(holders, Fiber.join);
          yield* Effect.sleep(300);
          stop.abort();
          yield* Fiber.join(fiber);
          const [job] = yield* listJobs(db);
          expect(job).toMatchObject({ status: "done", attempts: 0 });
        }),
      ),
    );
  });

  test("keeps working when the database is busy at start", {
    timeout: 15_000,
  }, async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const db = yield* openDatabase({ ...target.config, busyTimeoutMs: 150 });
          yield* db.migrate();
          const free = yield* Latch.make();
          const writers = db.dialect === "sqlite" ? 1 : 4;
          const ready = yield* Latch.make();
          let opened = 0;
          const holders = yield* Effect.forEach(Array.from({ length: writers }), () =>
            db
              .transaction(() =>
                Effect.gen(function* () {
                  opened += 1;
                  if (opened === writers) yield* ready.open;
                  yield* free.await;
                }),
              )
              .pipe(Effect.forkChild),
          );
          yield* ready.await;
          registerJob("ok", {
            timeout: Duration.seconds(1),
            run: () => Effect.void,
          });
          const stop = new AbortController();
          const fiber = yield* runWorker(db, stop.signal).pipe(Effect.forkChild);
          yield* Effect.sleep(400);
          const stopping = new AbortController();
          const blocked = yield* runWorker(db, stopping.signal).pipe(Effect.forkChild);
          yield* Effect.sleep(80);
          stopping.abort();
          yield* Fiber.join(blocked);
          yield* free.open;
          yield* Effect.forEach(holders, Fiber.join);
          const stored = yield* db.transaction((tx) => enqueue(tx, { type: "ok", payload: 1 }));
          yield* Effect.sleep(400);
          stop.abort();
          yield* Fiber.join(fiber);
          const [job] = yield* listJobs(db);
          expect(job).toMatchObject({ id: stored, status: "done", attempts: 0 });
        }),
      ),
    );
  });

  test("records an unexpected handler failure as handler, not timeout", async () => {
    await run((db) =>
      Effect.gen(function* () {
        registerJob("boom", {
          timeout: Duration.seconds(1),
          run: () => Effect.fail(new Error("nope") as never),
        });
        const id = yield* db.transaction((tx) => enqueue(tx, { type: "boom", payload: 1 }));
        expect(yield* processOnce(db)).toBe(true);
        const [job] = yield* listJobs(db);
        expect(job).toMatchObject({ id, status: "pending", attempts: 1, lastError: "handler" });
      }),
    );
  });

  test("mixed jobs end done or failed, and unknown types stay queued", {
    timeout: 15_000,
  }, async () => {
    await run((db) =>
      Effect.gen(function* () {
        const kinds = ["ok", "retry", "bad", "missing"] as const;
        for (let seed = 1; seed <= 12; seed++) {
          resetHandlers();
          registerJob("ok", { timeout: Duration.seconds(1), run: () => Effect.void });
          registerJob("retry", {
            timeout: Duration.seconds(1),
            run: () => Effect.fail(new RetryableJobFailure({ code: "later" })),
          });
          registerJob("bad", {
            timeout: Duration.seconds(1),
            run: () => Effect.fail(new PermanentJobFailure({ code: "bad" })),
          });
          const ids: { id: string; kind: (typeof kinds)[number] }[] = [];
          for (let index = 0; index < 6; index++) {
            const kind = kinds[(seed + index) % kinds.length] ?? "ok";
            const id = yield* db.transaction((tx) =>
              enqueue(tx, { type: kind, payload: { seed, index } }),
            );
            ids.push({ id, kind });
          }
          for (let step = 0; step < 40; step++) yield* processOnce(db);
          const jobs = yield* listJobs(db);
          for (const item of ids) {
            const job = jobs.find((row) => row.id === item.id);
            expect(job?.attempts ?? 0).toBeLessThanOrEqual(MAX_ATTEMPTS);
            if (item.kind === "ok") expect(job).toMatchObject({ status: "done" });
            if (item.kind === "retry") {
              expect(job).toMatchObject({ status: "failed", attempts: MAX_ATTEMPTS });
            }
            if (item.kind === "bad") expect(job).toMatchObject({ status: "failed", attempts: 1 });
            if (item.kind === "missing") {
              expect(job).toMatchObject({ status: "pending", attempts: 0 });
            }
          }
        }
      }),
    );
  });
});
