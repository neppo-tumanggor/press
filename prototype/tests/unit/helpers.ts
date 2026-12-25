import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase } from "../../db/client.ts";
import { prepareDatabase } from "../../db/setup.ts";

export const migrations = join(import.meta.dir, "..", "..", "db", "migrations");

export function tempDir() {
  return mkdtempSync(join(tmpdir(), "press-test-"));
}

export function freshDatabase(dir = tempDir()) {
  const db = openDatabase(dir);
  prepareDatabase(db, migrations);
  return db;
}
