// Compares the SQLite and the PostgreSQL form of a module's tables. Not part of the product.
import { is } from "drizzle-orm";
import { PgTable, getTableConfig as pgConfig } from "drizzle-orm/pg-core";
import { SQLiteTable, getTableConfig as sqliteConfig } from "drizzle-orm/sqlite-core";

interface Column {
  name: string;
  dataType: string;
  notNull: boolean;
  primary: boolean;
  hasDefault: boolean;
  isUnique: boolean;
}

/** One line for each column: everything that code using the table can notice. */
function describe(exportName: string, table: { name: string; columns: Column[] }): string[] {
  return table.columns.map((c) =>
    [exportName, table.name, c.name, c.dataType, c.notNull, c.primary, c.hasDefault, c.isUnique]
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
    is(value, SQLiteTable) ? describe(name, sqliteConfig(value)) : [],
  );
  const right = Object.entries(pg).flatMap(([name, value]) =>
    is(value, PgTable) ? describe(name, pgConfig(value)) : [],
  );
  return [
    ...left.filter((line) => !right.includes(line)).map((line) => `only SQLite: ${line}`),
    ...right.filter((line) => !left.includes(line)).map((line) => `only PostgreSQL: ${line}`),
  ];
}
