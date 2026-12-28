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
    },
    {
      "name": "0001_jobs-outbox",
      "hash": "fc8132413da04a7b4be2d77ed7446389cd295a890eae32d5fbb4033435015b54",
      "statements": [
        "CREATE TABLE `jobs` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`type` text NOT NULL,\n\t`status` text NOT NULL,\n\t`payload` text NOT NULL,\n\t`attempts` integer NOT NULL,\n\t`run_at` integer NOT NULL,\n\t`created_at` integer NOT NULL,\n\t`locked_until` integer,\n\t`last_error` text,\n\t`dedupe_key` text\n);\n",
        "\nCREATE INDEX `jobs_status_run_at` ON `jobs` (`status`,`run_at`);",
        "\nCREATE UNIQUE INDEX `jobs_dedupe_active` ON `jobs` (`dedupe_key`) WHERE \"jobs\".\"dedupe_key\" is not null and \"jobs\".\"status\" in ('pending', 'running');",
        "\nALTER TABLE `outbox` ADD `status` text DEFAULT 'pending' NOT NULL;",
        "\nALTER TABLE `outbox` ADD `attempts` integer DEFAULT 0 NOT NULL;",
        "\nALTER TABLE `outbox` ADD `locked_until` integer;",
        "\nALTER TABLE `outbox` ADD `last_error` text;"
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
    },
    {
      "name": "0001_jobs-outbox",
      "hash": "dcdaaf537efd2d89fda39706bb055a6b81ae95a7a8d35e4a280ab39a427c51a7",
      "statements": [
        "CREATE TABLE \"jobs\" (\n\t\"id\" uuid PRIMARY KEY NOT NULL,\n\t\"type\" text NOT NULL,\n\t\"status\" text NOT NULL,\n\t\"payload\" jsonb NOT NULL,\n\t\"attempts\" integer NOT NULL,\n\t\"run_at\" timestamp (3) with time zone NOT NULL,\n\t\"created_at\" timestamp (3) with time zone NOT NULL,\n\t\"locked_until\" timestamp (3) with time zone,\n\t\"last_error\" text,\n\t\"dedupe_key\" text\n);\n",
        "\nALTER TABLE \"outbox\" ADD COLUMN \"status\" text DEFAULT 'pending' NOT NULL;",
        "\nALTER TABLE \"outbox\" ADD COLUMN \"attempts\" integer DEFAULT 0 NOT NULL;",
        "\nALTER TABLE \"outbox\" ADD COLUMN \"locked_until\" timestamp (3) with time zone;",
        "\nALTER TABLE \"outbox\" ADD COLUMN \"last_error\" text;",
        "\nCREATE INDEX \"jobs_status_run_at\" ON \"jobs\" USING btree (\"status\",\"run_at\");",
        "\nCREATE UNIQUE INDEX \"jobs_dedupe_active\" ON \"jobs\" USING btree (\"dedupe_key\") WHERE \"jobs\".\"dedupe_key\" is not null and \"jobs\".\"status\" in ('pending', 'running');"
      ]
    }
  ]
};
