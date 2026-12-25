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
});
