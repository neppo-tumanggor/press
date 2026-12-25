import { DatabaseTooNew, MigrationChanged } from "./errors.ts";

export interface Migration {
  name: string;
  /** SHA-256 of the SQL, to notice a migration that was edited after it was applied. */
  hash: string;
  statements: string[];
}

export type Applied = Pick<Migration, "name" | "hash">;

/** The migrations still to run, or why this program must not touch the database. */
export function pending(
  known: Migration[],
  applied: Applied[],
): Migration[] | DatabaseTooNew | MigrationChanged {
  const byName = new Map(known.map((migration) => [migration.name, migration]));
  const unknown = applied.filter(({ name }) => !byName.has(name));
  if (unknown.length > 0) return new DatabaseTooNew({ names: unknown.map(({ name }) => name) });
  const changed = applied.find(({ name, hash }) => byName.get(name)?.hash !== hash);
  if (changed) return new MigrationChanged({ name: changed.name });
  const done = new Set(applied.map(({ name }) => name));
  return known.filter(({ name }) => !done.has(name));
}
