// Written by "bun run db:generate". Do not edit.
import type { Migration } from "../domain/migrations.ts";

export const MIGRATIONS: Record<"sqlite" | "postgres", Migration[]> = {
  "sqlite": [
    {
      "name": "0000_outbox",
      "hash": "acc0545a3ef8c46c5f2d593e18738235af528c3d42864e9e60ea0ca72f7e6ea7",
      "statements": [
        "CREATE TABLE `outbox` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`type` text NOT NULL,\n\t`version` integer NOT NULL,\n\t`occurred_at` integer NOT NULL,\n\t`actor_id` text,\n\t`payload` text NOT NULL\n);\n"
      ]
    }
  ],
  "postgres": [
    {
      "name": "0000_outbox",
      "hash": "d50b081c25708dedaf09e0ad8ed4c33d64005643a24a97f8b0ecb7d6764698ef",
      "statements": [
        "CREATE TABLE \"outbox\" (\n\t\"id\" uuid PRIMARY KEY NOT NULL,\n\t\"type\" text NOT NULL,\n\t\"version\" integer NOT NULL,\n\t\"occurred_at\" timestamp (3) with time zone NOT NULL,\n\t\"actor_id\" uuid,\n\t\"payload\" jsonb NOT NULL\n);\n"
      ]
    }
  ]
};
