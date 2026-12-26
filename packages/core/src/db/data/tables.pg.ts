// The same tables as tables.sqlite.ts, with PostgreSQL's own types.
import { integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const outbox = pgTable("outbox", {
  id: uuid("id").primaryKey(),
  type: text("type").notNull(),
  version: integer("version").notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true, precision: 3 }).notNull(),
  actorId: uuid("actor_id"),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
});
