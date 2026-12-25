// A table that exists only in tests.
import { integer as pgInteger, pgTable, text as pgText } from "drizzle-orm/pg-core";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { Dialect } from "../data/driver.ts";

const inSqlite = sqliteTable("items", {
  name: text("name").primaryKey(),
  count: integer("count").notNull(),
});
const inPostgres = pgTable("items", {
  name: pgText("name").primaryKey(),
  count: pgInteger("count").notNull(),
});

export const CREATE_ITEMS =
  "CREATE TABLE items (name text PRIMARY KEY, count integer NOT NULL CHECK (count >= 0))";

export const itemsFor = (dialect: Dialect): typeof inSqlite =>
  dialect === "sqlite" ? inSqlite : (inPostgres as unknown as typeof inSqlite);
