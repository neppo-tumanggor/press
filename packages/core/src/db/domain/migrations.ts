import { DatabaseTooNew, MigrationChanged, MigrationFailed } from "./errors.ts";

export interface Migration {
  name: string;
  /** SHA-256 of the SQL, to notice a migration that was edited after it was applied. */
  hash: string;
  statements: string[];
}

// Comments, quoted text and names, and PostgreSQL's $$ bodies, read from left to right.
const SKIPPED =
  /--[^\n]*|\/\*[\s\S]*?\*\/|'(?:[^']|'')*'|"(?:[^"]|"")*"|`[^`]*`|\$(\w*)\$[\s\S]*?\$\1\$/g;

/** The SQL without comments, and with a placeholder for anything quoted. */
export function code(sql: string): string {
  return sql.replace(SKIPPED, (found) => (/^(--|\/\*)/.test(found) ? " " : "x")).trim();
}

/**
 * A migration that commits or rolls back by itself would leave half of its changes behind, so no
 * such statement is run at all.
 */
export function endsTransaction(statement: string): boolean {
  const bare = code(statement);
  // END closes the body of a trigger; on its own it is PostgreSQL's other word for COMMIT.
  const words = /^create\s+(temp\w*\s+)?trigger\b/i.test(bare) ? "" : "|end";
  const control = new RegExp(
    `^(begin|start|commit|rollback|abort|savepoint|release|prepare\\s+transaction${words})\\b`,
    "i",
  );
  return bare.split(";").some((part) => control.test(part.trim()));
}

export type Applied = Pick<Migration, "name" | "hash">;

/** The migrations still to run, or why this program must not touch the database. */
export function pending(
  known: Migration[],
  applied: Applied[],
): Migration[] | DatabaseTooNew | MigrationChanged | MigrationFailed {
  const byName = new Map(known.map((migration) => [migration.name, migration]));
  const unknown = applied.filter(({ name }) => !byName.has(name));
  if (unknown.length > 0) return new DatabaseTooNew({ names: unknown.map(({ name }) => name) });
  const changed = applied.find(({ name, hash }) => byName.get(name)?.hash !== hash);
  if (changed) return new MigrationChanged({ name: changed.name });
  const done = new Set(applied.map(({ name }) => name));
  const todo = known.filter(({ name }) => !done.has(name));
  const unsafe = todo.find(({ statements }) => statements.some(endsTransaction));
  if (unsafe) return new MigrationFailed({ name: unsafe.name, code: "TRANSACTION_STATEMENT" });
  return todo;
}
