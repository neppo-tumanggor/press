import { Database as Sqlite } from "bun:sqlite";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { Cause, Data, Effect, Exit, Fiber } from "effect";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { Queries } from "../data/driver.ts";
import { CREATE_ITEMS, itemsFor } from "../testing/items.ts";
import { TARGETS, type Target, withDatabase } from "../testing/targets.ts";
import type { Database, Transaction } from "./database.ts";

class Refused extends Data.TaggedError("Refused")<Record<never, never>> {}

const add = (db: Database, tx: Transaction, name: string, count = 0) =>
  tx.query((q) => q.insert(itemsFor(db.dialect)).values({ name, count }));

const all = (db: Database) =>
  db.read((q) =>
    q.select().from(itemsFor(db.dialect)).orderBy(itemsFor(db.dialect).name).limit(100),
  );

describe.each(TARGETS)("transactions on $name", ({ create }) => {
  let target: Target;
  const run = <A, E>(use: (db: Database) => Effect.Effect<A, E>) =>
    withDatabase(target.config, use);

  beforeEach(async () => {
    target = await create();
    await target.sql(CREATE_ITEMS);
  });
  afterEach(() => target.remove());

  test("stores everything a command changed, or nothing wherever it fails", async () => {
    await run((db) =>
      Effect.gen(function* () {
        let stored = 0;
        for (let round = 0; round < 20; round++) {
          const writes = 1 + Math.floor(Math.random() * 4);
          // Up to `writes` the command fails after that many writes; above it, it succeeds.
          const failAfter = Math.floor(Math.random() * (writes + 3));
          const how = round % 2 === 0 ? Effect.fail(new Refused()) : Effect.die(new Error("bug"));
          const exit = yield* db
            .transaction((tx) =>
              Effect.gen(function* () {
                for (let i = 0; i < writes; i++) {
                  if (i === failAfter) return yield* how;
                  yield* add(db, tx, `${round}-${i}`);
                }
                if (failAfter === writes) return yield* how;
              }),
            )
            .pipe(Effect.exit);
          if (Exit.isSuccess(exit)) stored += writes;
          expect(Exit.isSuccess(exit)).toBe(failAfter > writes);
          expect(yield* all(db)).toHaveLength(stored);
        }
      }),
    );
  });

  test("stores nothing when cancelled, not even from work that wakes up later", async () => {
    await run((db) =>
      Effect.gen(function* () {
        let late: Promise<unknown> = Promise.resolve();
        const fiber = yield* db
          .transaction((tx) =>
            Effect.gen(function* () {
              yield* add(db, tx, "before");
              yield* tx.query((q) => {
                late = Bun.sleep(100).then(() =>
                  q.insert(itemsFor(db.dialect)).values({ name: "late", count: 0 }),
                );
                return late;
              });
            }),
          )
          .pipe(Effect.forkChild);
        yield* Effect.sleep(30);
        yield* Fiber.interrupt(fiber);
        yield* Effect.promise(() => late.catch(() => "refused"));
        expect(yield* all(db)).toEqual([]);
        // The turn was given back, so the next command runs.
        yield* db.transaction((tx) => add(db, tx, "next"));
        expect(yield* all(db)).toEqual([{ name: "next", count: 0 }]);
      }),
    );
  });

  test("shows nothing to readers before the command has finished", async () => {
    await run((db) =>
      Effect.gen(function* () {
        yield* db.transaction((tx) =>
          Effect.gen(function* () {
            yield* add(db, tx, "pending");
            expect(yield* all(db)).toEqual([]);
          }),
        );
        expect(yield* all(db)).toHaveLength(1);
      }),
    );
  });

  test("does not let a read change data", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const insert = (q: Queries) =>
          q.insert(itemsFor(db.dialect)).values({ name: "no", count: 0 });
        expect((yield* db.read(insert).pipe(Effect.flip))._tag).toBe("QueryFailed");
        expect(yield* all(db)).toEqual([]);
      }),
    );
  });

  test("names the broken rule the same way, and dooms the command even if caught", async () => {
    await run((db) =>
      Effect.gen(function* () {
        yield* db.transaction((tx) => add(db, tx, "taken"));
        const unique = yield* db
          .transaction((tx) =>
            Effect.gen(function* () {
              yield* add(db, tx, "other");
              yield* add(db, tx, "taken").pipe(Effect.ignore);
            }),
          )
          .pipe(Effect.flip);
        expect(unique).toMatchObject({ _tag: "ConstraintViolation", kind: "unique" });
        const check = yield* db.transaction((tx) => add(db, tx, "bad", -1)).pipe(Effect.flip);
        expect(check).toMatchObject({ _tag: "ConstraintViolation", kind: "check" });
        expect(yield* all(db)).toEqual([{ name: "taken", count: 0 }]);
      }),
    );
  });

  test("keeps stored values out of error messages", async () => {
    await run((db) =>
      Effect.gen(function* () {
        yield* db.transaction((tx) => add(db, tx, "person@example.test"));
        const error = yield* db
          .transaction((tx) => add(db, tx, "person@example.test"))
          .pipe(Effect.flip);
        expect(`${error.message} ${JSON.stringify(error)}`).not.toContain("person@");
      }),
    );
  });

  test("refuses a transaction inside a transaction", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const error = yield* db
          .transaction(() => db.transaction(() => Effect.void))
          .pipe(Effect.flip);
        expect(error._tag).toBe("NestedTransaction");
      }),
    );
  });

  test("gives the same result for commands at the same time as one after another", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const items = itemsFor(db.dialect);
        yield* db.transaction((tx) => add(db, tx, "counter"));
        const increase = db.transaction((tx) =>
          Effect.gen(function* () {
            const [row] = yield* tx.query((q) => q.select().from(items).limit(1));
            yield* Effect.sleep(5);
            yield* tx.query((q) => q.update(items).set({ count: (row?.count ?? 0) + 1 }));
          }),
        );
        const exits = yield* Effect.all(
          Array.from({ length: 10 }, () => Effect.exit(increase)),
          {
            concurrency: "unbounded",
          },
        );
        const succeeded = exits.filter(Exit.isSuccess).length;
        // Only PostgreSQL may give up, and only with "busy".
        for (const exit of exits.filter(Exit.isFailure)) {
          expect(Cause.squash(exit.cause)).toMatchObject({ _tag: "DatabaseBusy" });
        }
        expect(succeeded).toBeGreaterThan(0);
        expect((yield* all(db))[0]?.count).toBe(succeeded);
      }),
    );
  });

  test("fails as busy instead of waiting for a turn without end", async () => {
    await withDatabase({ ...target.config, busyTimeoutMs: 100 }, (db) =>
      Effect.gen(function* () {
        // One more command than can be open at the same time.
        const writers = db.dialect === "sqlite" ? 1 : 4;
        const hold = db.transaction(() => Effect.sleep(600));
        const holders = yield* Effect.forEach(Array.from({ length: writers }), () =>
          Effect.forkChild(hold),
        );
        yield* Effect.sleep(50);
        const error = yield* db.transaction(() => Effect.void).pipe(Effect.flip);
        expect(error._tag).toBe("DatabaseBusy");
        yield* Effect.forEach(holders, Fiber.join);
      }),
    );
  });

  test("stores nothing from a callback that goes on while the command is being undone", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const items = itemsFor(db.dialect);
        for (let round = 0; round < 10; round++) {
          let done: Promise<unknown> = Promise.resolve();
          const fiber = yield* db
            .transaction((tx) =>
              tx.query((q) => {
                done = (async () => {
                  for (let n = 0; n < 200; n++) {
                    await q.insert(items).values({ name: `${round}-${n}`, count: n });
                    await Bun.sleep(0);
                  }
                })();
                return done;
              }),
            )
            .pipe(Effect.forkChild);
          yield* Effect.sleep(3);
          yield* Fiber.interrupt(fiber);
          yield* Effect.promise(() => done.catch(() => "refused"));
        }
        expect(yield* all(db)).toEqual([]);
      }),
    );
  });

  test("stores nothing from a second query when the first one failed", async () => {
    await run((db) =>
      Effect.gen(function* () {
        yield* db.transaction((tx) => add(db, tx, "taken"));
        for (let round = 0; round < 10; round++) {
          const exit = yield* db
            .transaction((tx) =>
              Effect.all(
                [add(db, tx, "taken"), add(db, tx, `a${round}`), add(db, tx, `b${round}`)],
                { concurrency: "unbounded" },
              ),
            )
            .pipe(Effect.exit);
          expect(Exit.isFailure(exit)).toBe(true);
        }
        expect(yield* all(db)).toHaveLength(1);
      }),
    );
  });

  test("fails a command whose work caught a failed query by itself", async () => {
    await run((db) =>
      Effect.gen(function* () {
        yield* db.transaction((tx) => add(db, tx, "taken"));
        const error = yield* db
          .transaction((tx) =>
            Effect.gen(function* () {
              yield* add(db, tx, "important");
              yield* tx.query(async (q) => {
                const again = q.insert(itemsFor(db.dialect)).values({ name: "taken", count: 0 });
                return await Promise.resolve(again).then(
                  () => "stored",
                  () => "caught",
                );
              });
            }),
          )
          .pipe(Effect.flip);
        expect(error).toMatchObject({ _tag: "ConstraintViolation", kind: "unique" });
        expect(yield* all(db)).toHaveLength(1);
      }),
    );
  });

  test("runs nothing after a failed query, and reports that first failure", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const items = itemsFor(db.dialect);
        yield* db.transaction((tx) => add(db, tx, "taken"));
        const swallowing = async (q: Queries) => {
          await Promise.resolve(q.insert(items).values({ name: "taken", count: 0 })).catch(
            () => "caught",
          );
          await q.insert(items).values({ name: "after", count: 0 });
        };
        const command = yield* db.transaction((tx) => tx.query(swallowing)).pipe(Effect.flip);
        expect(command).toMatchObject({ _tag: "ConstraintViolation", kind: "unique" });
        expect(yield* all(db)).toHaveLength(1);
      }),
    );
  });

  test("fails a read that caught a failed query by itself", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const insert = async (q: Queries) =>
          await Promise.resolve(
            q.insert(itemsFor(db.dialect)).values({ name: "no", count: 0 }),
          ).catch(() => "caught");
        expect((yield* db.read(insert).pipe(Effect.flip))._tag).toBe("QueryFailed");
      }),
    );
  });

  // Each command reads both rows and changes another one. Only running them one after another
  // keeps the rule that at least one row stays at 1.
  test("keeps a rule over several rows between commands at the same time", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const items = itemsFor(db.dialect);
        yield* db.transaction((tx) =>
          Effect.all([add(db, tx, "first", 1), add(db, tx, "second", 1)]),
        );
        let runs = 0;
        const leave = (name: string) =>
          db.transaction((tx) =>
            Effect.gen(function* () {
              runs++;
              const rows = yield* tx.query((q) => q.select().from(items).limit(10));
              yield* Effect.sleep(50);
              if (rows.filter((row) => row.count === 1).length < 2) return;
              yield* tx.query((q) => q.update(items).set({ count: 0 }).where(eq(items.name, name)));
            }),
          );
        yield* Effect.all([leave("first"), leave("second")], { concurrency: "unbounded" });
        expect((yield* all(db)).filter((row) => row.count === 1)).toHaveLength(1);
        // PostgreSQL lets both run and then asks at least one to run again.
        // A command may retry more than once, so the count is a lower bound.
        if (db.dialect === "postgres") expect(runs).toBeGreaterThanOrEqual(3);
        else expect(runs).toBe(2);
      }),
    );
  });
});

const sqlite = TARGETS.filter((target) => target.name === "sqlite");
const postgres = TARGETS.filter((target) => target.name === "postgres");

describe.each(sqlite)("another process on $name", ({ create }) => {
  test("waits for its lock without freezing, then fails as busy", async () => {
    const target = await create();
    await target.sql(CREATE_ITEMS);
    const other = new Sqlite(join(target.config.dataDir, "press.db"));
    await withDatabase({ ...target.config, busyTimeoutMs: 300 }, (db) =>
      Effect.gen(function* () {
        other.run("BEGIN IMMEDIATE");
        let ticks = 0;
        const timer = setInterval(() => ticks++, 5);
        const started = Date.now();
        const error = yield* db.transaction(() => Effect.void).pipe(Effect.flip);
        clearInterval(timer);
        expect(error._tag).toBe("DatabaseBusy");
        expect(Date.now() - started).toBeLessThan(600);
        expect(ticks).toBeGreaterThan(20);
        other.run("ROLLBACK");
        yield* db.transaction((tx) => add(db, tx, "after"));
      }),
    );
    other.close();
    await target.remove();
  });
});

// A full disk can end a transaction in the middle of a command. A trigger does the same here.
describe.each(sqlite)("a transaction that $name ends by itself", ({ create }) => {
  test("stores nothing that the command does afterwards", async () => {
    const target = await create();
    await target.sql(CREATE_ITEMS);
    await target.sql(
      "CREATE TRIGGER stop BEFORE INSERT ON items WHEN NEW.name = 'full' " +
        "BEGIN SELECT RAISE(ROLLBACK, 'stop'); END",
    );
    await withDatabase(target.config, (db) =>
      Effect.gen(function* () {
        const exit = yield* db
          .transaction((tx) =>
            Effect.all(
              [add(db, tx, "before"), add(db, tx, "full"), add(db, tx, "after")].map((write) =>
                Effect.ignore(write),
              ),
            ),
          )
          .pipe(Effect.exit);
        expect(Exit.isFailure(exit)).toBe(true);
        expect(yield* all(db)).toEqual([]);
      }),
    );
    await target.remove();
  });
});

describe.skipIf(postgres.length === 0).each(postgres)(
  "a lost connection on $name",
  ({ create }) => {
    test("says that the result of COMMIT is unknown, and carries on", async () => {
      const target = await create();
      await target.sql(CREATE_ITEMS);
      await withDatabase(target.config, (db) =>
        Effect.gen(function* () {
          const stop = () =>
            target.sql(
              "SELECT pg_terminate_backend(pid) FROM pg_stat_activity " +
                "WHERE datname = current_database() AND pid <> pg_backend_pid()",
            );
          const error = yield* db
            .transaction((tx) => add(db, tx, "lost").pipe(Effect.andThen(Effect.promise(stop))))
            .pipe(Effect.flip);
          expect(error._tag).toBe("CommitUnknown");
          yield* db.transaction((tx) => add(db, tx, "next"));
          expect(yield* all(db)).toEqual([{ name: "next", count: 0 }]);
        }),
      );
      await target.remove();
    });
  },
);
