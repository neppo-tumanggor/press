import type { Dialect } from "../data/driver.ts";

/**
 * A module writes each table twice, for SQLite and for PostgreSQL, and its queries once. This
 * gives the queries the tables of the database in use, with SQLite's types for both.
 */
export function defineTables<T extends Record<string, unknown>>(tables: {
  sqlite: T;
  pg: Record<keyof T, unknown>;
}): (dialect: Dialect) => T {
  return (dialect) => (dialect === "sqlite" ? tables.sqlite : (tables.pg as T));
}

/** IDs are UUIDv7, made by the program, so that they sort by the time they were made. */
export const newId = (): string => Bun.randomUUIDv7();
