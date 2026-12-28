import { eq } from "drizzle-orm";
import { integer as pgInteger, real as pgReal, pgTable, timestamp } from "drizzle-orm/pg-core";
import { integer, real, sqliteTable } from "drizzle-orm/sqlite-core";
import { Effect, Exit } from "effect";
import { describe, expect, test } from "vitest";
import { outbox as pgOutbox } from "../data/tables.pg.ts";
import { outbox as sqliteOutbox } from "../data/tables.sqlite.ts";
import { differences } from "../testing/parity.ts";
import { TARGETS, withDatabase } from "../testing/targets.ts";
import { CREATE_KINDS, inPostgres, inSqlite } from "../testing/values.ts";
import type { Transaction } from "./database.ts";
import { publish } from "./publish.ts";
import { defineTables, newId } from "./tables.ts";

const tables = defineTables({ sqlite: { kinds: inSqlite }, pg: { kinds: inPostgres } });
const outbox = defineTables({ sqlite: { outbox: sqliteOutbox }, pg: { outbox: pgOutbox } });

const pick = <T>(from: T[]): T => from[Math.floor(Math.random() * from.length)] as T;
const PIECES = ["a", "Z", " ", "'", '"', "\\", "%", "\n", "中文", "é", "👩🏽‍💻", "\\u0000", "; --"];
const words = () =>
  Array.from({ length: Math.floor(Math.random() * 12) }, () => pick(PIECES)).join("");
const whole = () => pick([0, -1, 2_147_483_647, -2_147_483_648, Math.floor(Math.random() * 1e6)]);
// From year 100 to year 9999, to the millisecond. PostgreSQL gives earlier years back wrongly.
const FIRST = Date.parse("0100-01-01T00:00:00.000Z");
const LAST = Date.parse("9999-12-31T23:59:59.999Z");
const moment = () =>
  new Date(pick([0, -1, 1, FIRST, LAST, FIRST + Math.floor(Math.random() * (LAST - FIRST))]));
const json = (depth: number): unknown =>
  pick([
    () => words(),
    () => whole() / 8,
    () => Math.random() < 0.5,
    () => (depth > 2 ? "deep" : [json(depth + 1), null]),
    () => (depth > 2 ? {} : { [words()]: json(depth + 1), 名: null }),
  ])();

// Text that looks like JSON must stay text.
const bare = (): unknown => pick([words(), "123", "true", "null", '{"a":1}', 7, false, [words()]]);

describe.each(TARGETS)("tables on $name", ({ name, create }) => {
  test("reads back exactly what was written", async () => {
    const target = await create();
    await target.sql(CREATE_KINDS[name]);
    await withDatabase(target.config, (db) =>
      Effect.gen(function* () {
        const { kinds } = tables(db.dialect);
        for (let round = 0; round < 100; round++) {
          const row = {
            id: newId(),
            words: words(),
            amount: whole(),
            yes: Math.random() < 0.5,
            at: moment(),
            data: round % 2 === 0 ? { value: json(0) } : bare(),
            blank: pick([null, words()]),
          };
          yield* db.transaction((tx) => tx.query((q) => q.insert(kinds).values(row)));
          const read = yield* db.read((q) =>
            q.select().from(kinds).where(eq(kinds.id, row.id)).limit(1),
          );
          expect(read).toEqual([row]);
        }
      }),
    );
    await target.remove();
  });

  test("stores an event with the change it reports, or neither", async () => {
    const target = await create();
    await target.sql(CREATE_KINDS[name]);
    await withDatabase(target.config, (db) =>
      Effect.gen(function* () {
        yield* db.migrate();
        const { kinds } = tables(db.dialect);
        const changes = () => db.read((q) => q.select().from(kinds).limit(10));
        /** The change that the event reports. */
        const change = (tx: Transaction) =>
          tx.query((q) =>
            q.insert(kinds).values({
              id: newId(),
              words: "page",
              amount: 1,
              yes: true,
              at: new Date(),
              data: {},
            }),
          );
        const events = () => db.read((q) => q.select().from(outbox(db.dialect).outbox).limit(100));
        const actorId = newId();
        const event = { type: "PagePublished", version: 1, payload: { pageId: newId() } };

        const failed = yield* db
          .transaction((tx) =>
            Effect.gen(function* () {
              yield* change(tx);
              yield* publish(tx, event);
              return yield* Effect.fail("the command failed");
            }),
          )
          .pipe(Effect.exit);
        expect(Exit.isFailure(failed)).toBe(true);
        expect(yield* events()).toEqual([]);
        expect(yield* changes()).toEqual([]);

        const before = Date.now();
        const id = yield* db.transaction((tx) =>
          change(tx).pipe(Effect.andThen(publish(tx, { ...event, actorId }))),
        );
        expect(yield* changes()).toHaveLength(1);
        const [stored, ...others] = yield* events();
        expect(others).toEqual([]);
        expect(stored).toEqual({
          ...event,
          id,
          actorId,
          occurredAt: expect.any(Date),
          status: "pending",
          attempts: 0,
          lockedUntil: null,
          lastError: null,
          runAt: expect.any(Date),
        });
        expect(stored?.runAt.getTime()).toBe(stored?.occurredAt.getTime());
        expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
        expect(stored?.occurredAt.getTime()).toBeGreaterThanOrEqual(before);
        expect(stored?.occurredAt.getTime()).toBeLessThanOrEqual(Date.now());

        yield* db.transaction((tx) => publish(tx, event));
        expect((yield* events()).filter((row) => row.actorId === null)).toHaveLength(1);
      }),
    );
    await target.remove();
  });

  test("refuses an event that is not shaped like one, and stores nothing", async () => {
    const target = await create();
    await withDatabase(target.config, (db) =>
      Effect.gen(function* () {
        yield* db.migrate();
        const bad = { type: "", version: 0, payload: {} };
        const exit = yield* db.transaction((tx) => publish(tx, bad)).pipe(Effect.exit);
        expect(Exit.isFailure(exit)).toBe(true);
        expect(yield* db.read((q) => q.select().from(outbox(db.dialect).outbox).limit(1))).toEqual(
          [],
        );
      }),
    );
    await target.remove();
  });
});

describe("table parity", () => {
  test("finds no difference between equal tables", () => {
    expect(differences({ kinds: inSqlite }, { kinds: inPostgres })).toEqual([]);
  });

  const left = sqliteTable("t", { at: integer("at", { mode: "timestamp_ms" }).notNull() });
  const stamp = (name: string) => timestamp(name, { withTimezone: true, precision: 3 });

  test.each([
    ["another column name", pgTable("t", { at: stamp("when").notNull() })],
    ["another key in the code", pgTable("t", { when: stamp("at").notNull() })],
    ["another type", pgTable("t", { at: pgInteger("at").notNull() })],
    ["no milliseconds", pgTable("t", { at: timestamp("at", { precision: 0 }).notNull() })],
    ["a value that may be missing", pgTable("t", { at: stamp("at") })],
  ])("reports %s", (_, right) => {
    expect(differences({ t: left }, { t: right })).not.toEqual([]);
  });

  test("reports numbers that PostgreSQL would round", () => {
    const sqlite = sqliteTable("t", { n: real("n") });
    expect(differences({ t: sqlite }, { t: pgTable("t", { n: pgReal("n") }) })).not.toEqual([]);
  });
});
