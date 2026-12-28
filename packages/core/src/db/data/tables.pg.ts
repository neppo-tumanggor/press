// The same tables as tables.sqlite.ts, with PostgreSQL's own types.
import { sql } from "drizzle-orm";
import { integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const outbox = pgTable("outbox", {
  id: uuid("id").primaryKey(),
  type: text("type").notNull(),
  version: integer("version").notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true, precision: 3 }).notNull(),
  actorId: uuid("actor_id"),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  status: text("status").notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true, precision: 3 }),
  lastError: text("last_error"),
  // When the event may be tried again. Starts as occurred_at and moves to now after a retry.
  runAt: timestamp("run_at", { withTimezone: true, precision: 3 })
    .notNull()
    .default(sql`'1970-01-01 00:00:00+00'`),
});
