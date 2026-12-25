import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import type { Db } from "./client.ts";
import { page } from "./schema.ts";

export const SAMPLE_PAGE = {
  title: "Press prototype",
  body: "This page is served from one program file, with its text stored in SQLite.",
};

export function prepareDatabase(db: Db, migrationsFolder: string) {
  migrate(db, { migrationsFolder });
  if (db.select().from(page).limit(1).all().length === 0) {
    const row = { id: Bun.randomUUIDv7(), ...SAMPLE_PAGE, updatedAt: new Date().toISOString() };
    db.insert(page).values(row).run();
  }
}
