// Times are milliseconds since 1970 in UTC, JSON is text and IDs are UUIDv7 as text.
import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const outbox = sqliteTable("outbox", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  version: integer("version").notNull(),
  occurredAt: integer("occurred_at", { mode: "timestamp_ms" }).notNull(),
  actorId: text("actor_id"),
  payload: text("payload", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
  status: text("status").notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  lockedUntil: integer("locked_until", { mode: "timestamp_ms" }),
  lastError: text("last_error"),
  // When the event may be tried again. Starts as occurred_at and moves to now after a retry.
  runAt: integer("run_at", { mode: "timestamp_ms" }).notNull().default(sql`0`),
});
