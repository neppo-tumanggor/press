// Times are milliseconds since 1970 in UTC, JSON is text and IDs are UUIDv7 as text.
import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const jobs = sqliteTable(
  "jobs",
  {
    id: text("id").primaryKey(),
    type: text("type").notNull(),
    status: text("status").notNull(),
    payload: text("payload", { mode: "json" }).$type<unknown>().notNull(),
    attempts: integer("attempts").notNull(),
    runAt: integer("run_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    lockedUntil: integer("locked_until", { mode: "timestamp_ms" }),
    lastError: text("last_error"),
    dedupeKey: text("dedupe_key"),
  },
  (table) => [
    index("jobs_status_run_at").on(table.status, table.runAt),
    uniqueIndex("jobs_dedupe_active")
      .on(table.dedupeKey)
      .where(sql`${table.dedupeKey} is not null and ${table.status} in ('pending', 'running')`),
  ],
);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const emailSends = sqliteTable("email_sends", {
  jobId: text("job_id").primaryKey(),
  sentAt: integer("sent_at", { mode: "timestamp_ms" }).notNull(),
});

export const mailStatus = sqliteTable("mail_status", {
  id: text("id").primaryKey(),
  outcome: text("outcome").notNull(),
  errorCode: text("error_code"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});
