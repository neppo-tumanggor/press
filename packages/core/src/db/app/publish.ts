import { Effect } from "effect";
import { outbox as inPostgres } from "../data/tables.pg.ts";
import { outbox as inSqlite } from "../data/tables.sqlite.ts";
import type { DatabaseError } from "../domain/errors.ts";
import { type NewEvent, newEvent } from "../domain/events.ts";
import type { Transaction } from "./database.ts";
import { defineTables, newId } from "./tables.ts";

const tables = defineTables({ sqlite: { outbox: inSqlite }, pg: { outbox: inPostgres } });

/**
 * Records an event in the outbox, in the same transaction as the change it reports: both are
 * stored, or neither is. Returns the ID of the event.
 */
export function publish(tx: Transaction, event: NewEvent): Effect.Effect<string, DatabaseError> {
  return Effect.gen(function* () {
    // A wrong event is a mistake in the program, so it stops the command as a defect.
    const checked = yield* Effect.sync(() => newEvent.parse(event));
    const id = newId();
    const occurredAt = new Date();
    yield* tx.query((queries) =>
      queries
        .insert(tables(tx.dialect).outbox)
        .values({ ...checked, id, occurredAt, runAt: occurredAt }),
    );
    return id;
  });
}
