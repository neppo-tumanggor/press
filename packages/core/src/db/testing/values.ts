// A table with one column of every kind that Press stores. Only for tests.
import {
  boolean,
  jsonb,
  integer as pgInteger,
  pgTable,
  text as pgText,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const inSqlite = sqliteTable("kinds", {
  id: text("id").primaryKey(),
  words: text("words").notNull(),
  amount: integer("amount").notNull(),
  yes: integer("yes", { mode: "boolean" }).notNull(),
  at: integer("at", { mode: "timestamp_ms" }).notNull(),
  data: text("data", { mode: "json" }).$type<unknown>().notNull(),
  blank: text("blank"),
});

export const inPostgres = pgTable("kinds", {
  id: uuid("id").primaryKey(),
  words: pgText("words").notNull(),
  amount: pgInteger("amount").notNull(),
  yes: boolean("yes").notNull(),
  at: timestamp("at", { withTimezone: true, precision: 3 }).notNull(),
  data: jsonb("data").$type<unknown>().notNull(),
  blank: pgText("blank"),
});

export const CREATE_KINDS = {
  sqlite:
    "CREATE TABLE kinds (id text PRIMARY KEY, words text NOT NULL, amount integer NOT NULL, " +
    "yes integer NOT NULL, at integer NOT NULL, data text NOT NULL, blank text)",
  postgres:
    "CREATE TABLE kinds (id uuid PRIMARY KEY, words text NOT NULL, amount integer NOT NULL, " +
    "yes boolean NOT NULL, at timestamptz(3) NOT NULL, data jsonb NOT NULL, blank text)",
};
