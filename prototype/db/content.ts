import { copyFileSync, mkdirSync } from "node:fs";
import { extname, join } from "node:path";
import type { Db } from "./client.ts";
import { image, job, page } from "./schema.ts";

export function setContent(db: Db, title: string, body: string) {
  db.update(page).set({ title, body, updatedAt: new Date().toISOString() }).run();
}

export function addImage(db: Db, dataDir: string, file: string): string {
  const id = Bun.randomUUIDv7();
  const originals = join(dataDir, "media", "originals");
  mkdirSync(originals, { recursive: true });
  const originalPath = join("media", "originals", `${id}${extname(file).toLowerCase()}`);
  copyFileSync(file, join(dataDir, originalPath));
  const now = new Date().toISOString();
  db.transaction((tx) => {
    tx.insert(image).values({ id, originalPath, status: "pending", createdAt: now }).run();
    tx.insert(job)
      .values({
        id: Bun.randomUUIDv7(),
        type: "resize-image",
        payload: id,
        runAfter: now,
        status: "pending",
      })
      .run();
  });
  return id;
}
