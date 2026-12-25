import { join } from "node:path";
import { eq } from "drizzle-orm";
import { openDatabase } from "../db/client.ts";
import { image } from "../db/schema.ts";
import { exitWithParent } from "./exit-with-parent.ts";
import { claimJob, completeJob, failJob, recoverJobs } from "./queue.ts";
import { BadImage, resizeImage } from "./resize.ts";

const dataDir = process.env.PRESS_DATA;
if (!dataDir) throw new Error("PRESS_DATA is not set.");

exitWithParent();
const db = openDatabase(dataDir);
recoverJobs(db);

while (true) {
  const next = claimJob(db);
  if (!next) {
    await Bun.sleep(500);
    continue;
  }
  try {
    const row = db.select().from(image).where(eq(image.id, next.payload)).get();
    if (!row) throw new BadImage("The image record is missing.");
    const size = await resizeImage(
      join(dataDir, row.originalPath),
      join(dataDir, "media-cache", row.id),
    );
    completeJob(db, next, size);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`[worker] image ${next.payload} failed: ${reason}`);
    failJob(db, next, reason, error instanceof BadImage);
  }
}
