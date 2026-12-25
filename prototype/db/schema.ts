import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const page = sqliteTable("page", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const image = sqliteTable("image", {
  id: text("id").primaryKey(),
  originalPath: text("original_path").notNull(),
  // Filled in by the background process once it has read the file.
  width: integer("width"),
  height: integer("height"),
  status: text("status", { enum: ["pending", "ready", "failed"] }).notNull(),
  error: text("error"),
  createdAt: text("created_at").notNull(),
});

export const job = sqliteTable(
  "job",
  {
    id: text("id").primaryKey(),
    type: text("type", { enum: ["resize-image"] }).notNull(),
    payload: text("payload").notNull(),
    attempts: integer("attempts").notNull().default(0),
    runAfter: text("run_after").notNull(),
    lockedUntil: text("locked_until"),
    status: text("status", { enum: ["pending", "running", "done", "failed"] }).notNull(),
  },
  (table) => [index("job_status_run_after").on(table.status, table.runAfter)],
);
