import { Database } from "bun:sqlite";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/bun-sqlite";
import * as schema from "./schema.ts";

export function openDatabase(dataDir: string) {
  const sqlite = new Database(join(dataDir, "press.db"), { create: true });
  // The timeout comes first so that switching to WAL also waits for other processes.
  sqlite.run("PRAGMA busy_timeout = 5000");
  sqlite.run("PRAGMA journal_mode = WAL");
  return drizzle(sqlite, { schema });
}

export type Db = ReturnType<typeof openDatabase>;
