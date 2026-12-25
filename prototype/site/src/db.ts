import { type Db, openDatabase } from "../../db/client.ts";

let db: Db | undefined;

export function dataDir(): string {
  const dir = process.env.PRESS_DATA;
  if (!dir) throw new Error("PRESS_DATA is not set.");
  return dir;
}

export function database(): Db {
  db ??= openDatabase(dataDir());
  return db;
}
