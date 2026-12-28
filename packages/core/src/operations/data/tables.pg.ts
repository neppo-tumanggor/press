// The same tables as tables.sqlite.ts, with PostgreSQL's own types.
import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const jobs = pgTable(
  "jobs",
  {
    id: uuid("id").primaryKey(),
    type: text("type").notNull(),
    status: text("status").notNull(),
    payload: jsonb("payload").$type<unknown>().notNull(),
    attempts: integer("attempts").notNull(),
    runAt: timestamp("run_at", { withTimezone: true, precision: 3 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, precision: 3 }).notNull(),
    lockedUntil: timestamp("locked_until", { withTimezone: true, precision: 3 }),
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

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, precision: 3 }).notNull(),
});

export const emailSends = pgTable("email_sends", {
  jobId: uuid("job_id").primaryKey(),
  sentAt: timestamp("sent_at", { withTimezone: true, precision: 3 }).notNull(),
});

export const mailStatus = pgTable("mail_status", {
  id: text("id").primaryKey(),
  outcome: text("outcome").notNull(),
  errorCode: text("error_code"),
  updatedAt: timestamp("updated_at", { withTimezone: true, precision: 3 }).notNull(),
});
