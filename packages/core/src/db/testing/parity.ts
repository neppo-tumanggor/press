// Compares the SQLite and the PostgreSQL form of a module's tables. Not part of the product.
import { getTableColumns, is } from "drizzle-orm";
import { PgTable, getTableConfig as pgConfig } from "drizzle-orm/pg-core";
import { SQLiteTable, getTableConfig as sqliteConfig } from "drizzle-orm/sqlite-core";

interface Column {
  name: string;
  columnType: string;
  notNull: boolean;
  primary: boolean;
  hasDefault: boolean;
  isUnique: boolean;
}

/** What a column holds, or the Drizzle type itself when Press has no pair for it. */
function kind(column: Column): string {
  const { columnType } = column;
  const { mode, precision, withTimezone } = column as unknown as {
    mode?: string;
    precision?: number;
    withTimezone?: boolean;
  };
  switch (columnType) {
    case "SQLiteText":
    case "PgText":
    case "PgUUID":
      return "text";
    case "SQLiteTextJson":
    case "PgJsonb":
      return "json";
    case "SQLiteInteger":
    case "PgInteger":
    case "PgBigInt53":
      return "integer";
    case "SQLiteBoolean":
    case "PgBoolean":
      return "boolean";
    // Only to the millisecond and in UTC.
    case "SQLiteTimestamp":
      return mode === "timestamp_ms" ? "time" : "time in seconds";
    case "PgTimestamp":
      return withTimezone && precision === 3 ? "time" : `time ${precision} ${withTimezone}`;
    default:
      return columnType;
  }
}

/** One line for each column: everything that code using the table can notice. */
function describe(
  exportName: string,
  tableName: string,
  columns: Record<string, Column>,
): string[] {
  return Object.entries(columns).map(([key, c]) =>
    [exportName, tableName, key, c.name, kind(c), c.notNull, c.primary, c.hasDefault, c.isUnique]
      .map(String)
      .join(" "),
  );
}

/** The differences between the two, as lines that one side has and the other does not. */
export function differences(
  sqlite: Record<string, unknown>,
  pg: Record<string, unknown>,
): string[] {
  const left = Object.entries(sqlite).flatMap(([name, value]) =>
    is(value, SQLiteTable) ? describe(name, sqliteConfig(value).name, getTableColumns(value)) : [],
  );
  const right = Object.entries(pg).flatMap(([name, value]) =>
    is(value, PgTable) ? describe(name, pgConfig(value).name, getTableColumns(value)) : [],
  );
  return [
    ...left.filter((line) => !right.includes(line)).map((line) => `only SQLite: ${line}`),
    ...right.filter((line) => !left.includes(line)).map((line) => `only PostgreSQL: ${line}`),
  ];
}
