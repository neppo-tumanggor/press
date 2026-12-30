// Written by "bun run db:generate". Do not edit.
import type { Migration } from "../domain/migrations.ts";

export const MIGRATIONS: Record<"sqlite" | "postgres", Migration[]> = {
  "sqlite": [
    {
      "name": "0000_outbox",
      "hash": "1134a717279e8f2e8c2c5f52d439617427c45a8cc090658008723c8056fda0bd",
      "statements": [
        "CREATE TABLE `outbox` (\r\n\t`id` text PRIMARY KEY NOT NULL,\r\n\t`type` text NOT NULL,\r\n\t`version` integer NOT NULL,\r\n\t`occurred_at` integer NOT NULL,\r\n\t`actor_id` text,\r\n\t`payload` text NOT NULL\r\n);\r\n"
      ]
    },
    {
      "name": "0001_jobs-outbox",
      "hash": "ae773b7456e2d64be87263916ebf2adf089cdb46b0c629bbc068cbd1322c16bd",
      "statements": [
        "CREATE TABLE `jobs` (\r\n\t`id` text PRIMARY KEY NOT NULL,\r\n\t`type` text NOT NULL,\r\n\t`status` text NOT NULL,\r\n\t`payload` text NOT NULL,\r\n\t`attempts` integer NOT NULL,\r\n\t`run_at` integer NOT NULL,\r\n\t`created_at` integer NOT NULL,\r\n\t`locked_until` integer,\r\n\t`last_error` text,\r\n\t`dedupe_key` text\r\n);\r\n",
        "\r\nCREATE INDEX `jobs_status_run_at` ON `jobs` (`status`,`run_at`);",
        "\r\nCREATE UNIQUE INDEX `jobs_dedupe_active` ON `jobs` (`dedupe_key`) WHERE \"jobs\".\"dedupe_key\" is not null and \"jobs\".\"status\" in ('pending', 'running');",
        "\r\nALTER TABLE `outbox` ADD `status` text DEFAULT 'pending' NOT NULL;",
        "\r\nALTER TABLE `outbox` ADD `attempts` integer DEFAULT 0 NOT NULL;",
        "\r\nALTER TABLE `outbox` ADD `locked_until` integer;",
        "\r\nALTER TABLE `outbox` ADD `last_error` text;",
        "\r\nALTER TABLE `outbox` ADD `run_at` integer DEFAULT 0 NOT NULL;",
        "\r\nUPDATE `outbox` SET `run_at` = `occurred_at`;"
      ]
    },
    {
      "name": "0002_mail-settings",
      "hash": "57f837f93627069119b165ef165964910d3d1e6647817e246156d9f9aae50303",
      "statements": [
        "CREATE TABLE `settings` (\r\n\t`key` text PRIMARY KEY NOT NULL,\r\n\t`value` text NOT NULL,\r\n\t`updated_at` integer NOT NULL\r\n);\r\n"
      ]
    },
    {
      "name": "0003_mail-send",
      "hash": "fc270a708f2f8fd41e1aa80848f69c93cc5ffa69998b0316ed564f88d638ddd0",
      "statements": [
        "CREATE TABLE `email_sends` (\r\n\t`job_id` text PRIMARY KEY NOT NULL,\r\n\t`sent_at` integer NOT NULL\r\n);\r\n"
      ]
    },
    {
      "name": "0004_mail-status",
      "hash": "e02f808ac9e8aab94c2a226389c39505898f4894651ee552dd502150543a5931",
      "statements": [
        "CREATE TABLE `mail_status` (\r\n\t`id` text PRIMARY KEY NOT NULL,\r\n\t`outcome` text NOT NULL,\r\n\t`error_code` text,\r\n\t`updated_at` integer NOT NULL\r\n);\r\n"
      ]
    },
    {
      "name": "0005_add-identity",
      "hash": "81f3865dc70e5e2efe7b1c795e7f5ab5db55b8f9480782fe5346449be82c529f",
      "statements": [
        "CREATE TABLE `invitations` (\r\n\t`id` text PRIMARY KEY NOT NULL,\r\n\t`email` text NOT NULL,\r\n\t`role` text NOT NULL,\r\n\t`token_hash` text NOT NULL,\r\n\t`invited_by` text NOT NULL,\r\n\t`expires_at` integer NOT NULL,\r\n\t`accepted_at` integer,\r\n\t`created_at` integer NOT NULL\r\n);\r\n",
        "\r\nCREATE UNIQUE INDEX `invitations_token_hash_unique` ON `invitations` (`token_hash`);",
        "\r\nCREATE INDEX `invitations_email` ON `invitations` (`email`);",
        "\r\nCREATE TABLE `login_attempts` (\r\n\t`id` text PRIMARY KEY NOT NULL,\r\n\t`scope` text NOT NULL,\r\n\t`key` text NOT NULL,\r\n\t`attempted_at` integer NOT NULL\r\n);\r\n",
        "\r\nCREATE INDEX `login_attempts_scope_key_at` ON `login_attempts` (`scope`,`key`,`attempted_at`);",
        "\r\nCREATE TABLE `password_resets` (\r\n\t`id` text PRIMARY KEY NOT NULL,\r\n\t`user_id` text NOT NULL,\r\n\t`token_hash` text NOT NULL,\r\n\t`expires_at` integer NOT NULL,\r\n\t`used_at` integer,\r\n\t`created_at` integer NOT NULL\r\n);\r\n",
        "\r\nCREATE UNIQUE INDEX `password_resets_token_hash_unique` ON `password_resets` (`token_hash`);",
        "\r\nCREATE INDEX `password_resets_user_id` ON `password_resets` (`user_id`);",
        "\r\nCREATE TABLE `sessions` (\r\n\t`id` text PRIMARY KEY NOT NULL,\r\n\t`user_id` text NOT NULL,\r\n\t`token_hash` text NOT NULL,\r\n\t`expires_at` integer NOT NULL,\r\n\t`created_at` integer NOT NULL\r\n);\r\n",
        "\r\nCREATE UNIQUE INDEX `sessions_token_hash_unique` ON `sessions` (`token_hash`);",
        "\r\nCREATE INDEX `sessions_user_id` ON `sessions` (`user_id`);",
        "\r\nCREATE TABLE `setup_codes` (\r\n\t`id` text PRIMARY KEY NOT NULL,\r\n\t`code_hash` text NOT NULL,\r\n\t`used_at` integer,\r\n\t`created_at` integer NOT NULL\r\n);\r\n",
        "\r\nCREATE TABLE `users` (\r\n\t`id` text PRIMARY KEY NOT NULL,\r\n\t`email` text NOT NULL,\r\n\t`name` text NOT NULL,\r\n\t`password_hash` text NOT NULL,\r\n\t`role` text NOT NULL,\r\n\t`status` text NOT NULL,\r\n\t`locale` text NOT NULL,\r\n\t`created_at` integer NOT NULL,\r\n\t`updated_at` integer NOT NULL\r\n);\r\n",
        "\r\nCREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);"
      ]
    },
    {
      "name": "0006_stiff_tony_stark",
      "hash": "a9379ddaab20ec0767503c24a9e1f6277bb85f5b404d971ab93cf4f5fe23f3d2",
      "statements": [
        "CREATE TABLE `role_permissions` (\n\t`role_id` text NOT NULL,\n\t`permission` text NOT NULL,\n\tPRIMARY KEY(`role_id`, `permission`)\n);\n",
        "\nCREATE INDEX `role_permissions_permission` ON `role_permissions` (`permission`);",
        "\nCREATE TABLE `roles` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`key` text NOT NULL,\n\t`name` text NOT NULL,\n\t`name_key` text NOT NULL,\n\t`description` text,\n\t`is_built_in` integer NOT NULL,\n\t`created_at` integer NOT NULL,\n\t`updated_at` integer NOT NULL\n);\n",
        "\nCREATE UNIQUE INDEX `roles_key_unique` ON `roles` (`key`);",
        "\nCREATE UNIQUE INDEX `roles_name_key_unique` ON `roles` (`name_key`);",
        "\nCREATE INDEX `users_status_role` ON `users` (`status`,`role`);",
        "\nINSERT INTO `roles` (`id`,`key`,`name`,`name_key`,`description`,`is_built_in`,`created_at`,`updated_at`) VALUES\n\t('01900000-0000-7000-8000-000000000001','admin','Admin','admin',NULL,1,0,0),\n\t('01900000-0000-7000-8000-000000000002','designer','Designer','designer',NULL,1,0,0),\n\t('01900000-0000-7000-8000-000000000003','editor','Editor','editor',NULL,1,0,0),\n\t('01900000-0000-7000-8000-000000000004','author','Author','author',NULL,1,0,0);",
        "\nINSERT INTO `role_permissions` (`role_id`,`permission`) VALUES\n\t('01900000-0000-7000-8000-000000000001','users.manage'),\n\t('01900000-0000-7000-8000-000000000001','site.manage'),\n\t('01900000-0000-7000-8000-000000000001','extensions.manage'),\n\t('01900000-0000-7000-8000-000000000001','design.manage'),\n\t('01900000-0000-7000-8000-000000000001','content.types.manage'),\n\t('01900000-0000-7000-8000-000000000001','content.write'),\n\t('01900000-0000-7000-8000-000000000001','content.write.own'),\n\t('01900000-0000-7000-8000-000000000001','content.publish'),\n\t('01900000-0000-7000-8000-000000000001','content.publish.own'),\n\t('01900000-0000-7000-8000-000000000001','media.manage'),\n\t('01900000-0000-7000-8000-000000000001','engagement.moderate'),\n\t('01900000-0000-7000-8000-000000000001','insights.read'),\n\t('01900000-0000-7000-8000-000000000001','audit.read'),\n\t('01900000-0000-7000-8000-000000000002','design.manage'),\n\t('01900000-0000-7000-8000-000000000002','content.write'),\n\t('01900000-0000-7000-8000-000000000002','content.publish'),\n\t('01900000-0000-7000-8000-000000000002','media.manage'),\n\t('01900000-0000-7000-8000-000000000003','content.write'),\n\t('01900000-0000-7000-8000-000000000003','content.publish'),\n\t('01900000-0000-7000-8000-000000000003','media.manage'),\n\t('01900000-0000-7000-8000-000000000003','engagement.moderate'),\n\t('01900000-0000-7000-8000-000000000004','content.write.own'),\n\t('01900000-0000-7000-8000-000000000004','content.publish.own'),\n\t('01900000-0000-7000-8000-000000000004','media.manage');"
      ]
    }
  ],
  "postgres": [
    {
      "name": "0000_outbox",
      "hash": "2a53ffe5cdf141a2c4135d57cca581a54070d742520648ff3823cf9d804668e6",
      "statements": [
        "CREATE TABLE \"outbox\" (\r\n\t\"id\" uuid PRIMARY KEY NOT NULL,\r\n\t\"type\" text NOT NULL,\r\n\t\"version\" integer NOT NULL,\r\n\t\"occurred_at\" timestamp (3) with time zone NOT NULL,\r\n\t\"actor_id\" uuid,\r\n\t\"payload\" jsonb NOT NULL\r\n);\r\n"
      ]
    },
    {
      "name": "0001_jobs-outbox",
      "hash": "83540a5bdaa32581a9956168e3dc20db6aeaa7150ae2d07da3be71e1530b8286",
      "statements": [
        "CREATE TABLE \"jobs\" (\r\n\t\"id\" uuid PRIMARY KEY NOT NULL,\r\n\t\"type\" text NOT NULL,\r\n\t\"status\" text NOT NULL,\r\n\t\"payload\" jsonb NOT NULL,\r\n\t\"attempts\" integer NOT NULL,\r\n\t\"run_at\" timestamp (3) with time zone NOT NULL,\r\n\t\"created_at\" timestamp (3) with time zone NOT NULL,\r\n\t\"locked_until\" timestamp (3) with time zone,\r\n\t\"last_error\" text,\r\n\t\"dedupe_key\" text\r\n);\r\n",
        "\r\nALTER TABLE \"outbox\" ADD COLUMN \"status\" text DEFAULT 'pending' NOT NULL;",
        "\r\nALTER TABLE \"outbox\" ADD COLUMN \"attempts\" integer DEFAULT 0 NOT NULL;",
        "\r\nALTER TABLE \"outbox\" ADD COLUMN \"locked_until\" timestamp (3) with time zone;",
        "\r\nALTER TABLE \"outbox\" ADD COLUMN \"last_error\" text;",
        "\r\nALTER TABLE \"outbox\" ADD COLUMN \"run_at\" timestamp (3) with time zone DEFAULT '1970-01-01 00:00:00+00' NOT NULL;",
        "\r\nUPDATE \"outbox\" SET \"run_at\" = \"occurred_at\";",
        "\r\nCREATE INDEX \"jobs_status_run_at\" ON \"jobs\" USING btree (\"status\",\"run_at\");",
        "\r\nCREATE UNIQUE INDEX \"jobs_dedupe_active\" ON \"jobs\" USING btree (\"dedupe_key\") WHERE \"jobs\".\"dedupe_key\" is not null and \"jobs\".\"status\" in ('pending', 'running');"
      ]
    },
    {
      "name": "0002_mail-settings",
      "hash": "8f2b8f2931a2aac05e4a9ee88d6dcb7e2a95b21d2978d7e8fe1082db4a4dd60a",
      "statements": [
        "CREATE TABLE \"settings\" (\r\n\t\"key\" text PRIMARY KEY NOT NULL,\r\n\t\"value\" text NOT NULL,\r\n\t\"updated_at\" timestamp (3) with time zone NOT NULL\r\n);\r\n"
      ]
    },
    {
      "name": "0003_mail-send",
      "hash": "e008e8e2fb924489189cbada1aafec1f529dd6362b29e117be17ed1fd82d3df5",
      "statements": [
        "CREATE TABLE \"email_sends\" (\r\n\t\"job_id\" uuid PRIMARY KEY NOT NULL,\r\n\t\"sent_at\" timestamp (3) with time zone NOT NULL\r\n);\r\n"
      ]
    },
    {
      "name": "0004_mail-status",
      "hash": "83de49cb8e7f31f00ea4466bf815f7e8034fc74e850472658a094a233022f0e7",
      "statements": [
        "CREATE TABLE \"mail_status\" (\r\n\t\"id\" text PRIMARY KEY NOT NULL,\r\n\t\"outcome\" text NOT NULL,\r\n\t\"error_code\" text,\r\n\t\"updated_at\" timestamp (3) with time zone NOT NULL\r\n);\r\n"
      ]
    },
    {
      "name": "0005_add-identity",
      "hash": "2da9451590ba13313fbe36dec95518f395d7d83df3e1d5f4f3af0398477d76e2",
      "statements": [
        "CREATE TABLE \"invitations\" (\r\n\t\"id\" uuid PRIMARY KEY NOT NULL,\r\n\t\"email\" text NOT NULL,\r\n\t\"role\" text NOT NULL,\r\n\t\"token_hash\" text NOT NULL,\r\n\t\"invited_by\" uuid NOT NULL,\r\n\t\"expires_at\" timestamp (3) with time zone NOT NULL,\r\n\t\"accepted_at\" timestamp (3) with time zone,\r\n\t\"created_at\" timestamp (3) with time zone NOT NULL\r\n);\r\n",
        "\r\nCREATE TABLE \"login_attempts\" (\r\n\t\"id\" uuid PRIMARY KEY NOT NULL,\r\n\t\"scope\" text NOT NULL,\r\n\t\"key\" text NOT NULL,\r\n\t\"attempted_at\" timestamp (3) with time zone NOT NULL\r\n);\r\n",
        "\r\nCREATE TABLE \"password_resets\" (\r\n\t\"id\" uuid PRIMARY KEY NOT NULL,\r\n\t\"user_id\" uuid NOT NULL,\r\n\t\"token_hash\" text NOT NULL,\r\n\t\"expires_at\" timestamp (3) with time zone NOT NULL,\r\n\t\"used_at\" timestamp (3) with time zone,\r\n\t\"created_at\" timestamp (3) with time zone NOT NULL\r\n);\r\n",
        "\r\nCREATE TABLE \"sessions\" (\r\n\t\"id\" uuid PRIMARY KEY NOT NULL,\r\n\t\"user_id\" uuid NOT NULL,\r\n\t\"token_hash\" text NOT NULL,\r\n\t\"expires_at\" timestamp (3) with time zone NOT NULL,\r\n\t\"created_at\" timestamp (3) with time zone NOT NULL\r\n);\r\n",
        "\r\nCREATE TABLE \"setup_codes\" (\r\n\t\"id\" text PRIMARY KEY NOT NULL,\r\n\t\"code_hash\" text NOT NULL,\r\n\t\"used_at\" timestamp (3) with time zone,\r\n\t\"created_at\" timestamp (3) with time zone NOT NULL\r\n);\r\n",
        "\r\nCREATE TABLE \"users\" (\r\n\t\"id\" uuid PRIMARY KEY NOT NULL,\r\n\t\"email\" text NOT NULL,\r\n\t\"name\" text NOT NULL,\r\n\t\"password_hash\" text NOT NULL,\r\n\t\"role\" text NOT NULL,\r\n\t\"status\" text NOT NULL,\r\n\t\"locale\" text NOT NULL,\r\n\t\"created_at\" timestamp (3) with time zone NOT NULL,\r\n\t\"updated_at\" timestamp (3) with time zone NOT NULL\r\n);\r\n",
        "\r\nCREATE UNIQUE INDEX \"invitations_token_hash_unique\" ON \"invitations\" USING btree (\"token_hash\");",
        "\r\nCREATE INDEX \"invitations_email\" ON \"invitations\" USING btree (\"email\");",
        "\r\nCREATE INDEX \"login_attempts_scope_key_at\" ON \"login_attempts\" USING btree (\"scope\",\"key\",\"attempted_at\");",
        "\r\nCREATE UNIQUE INDEX \"password_resets_token_hash_unique\" ON \"password_resets\" USING btree (\"token_hash\");",
        "\r\nCREATE INDEX \"password_resets_user_id\" ON \"password_resets\" USING btree (\"user_id\");",
        "\r\nCREATE UNIQUE INDEX \"sessions_token_hash_unique\" ON \"sessions\" USING btree (\"token_hash\");",
        "\r\nCREATE INDEX \"sessions_user_id\" ON \"sessions\" USING btree (\"user_id\");",
        "\r\nCREATE UNIQUE INDEX \"users_email_unique\" ON \"users\" USING btree (\"email\");"
      ]
    },
    {
      "name": "0006_concerned_silverclaw",
      "hash": "3cf4a776a5204f0a9471e1c3052af6ada9abbe9af332c28f6e84ea461082c440",
      "statements": [
        "CREATE TABLE \"role_permissions\" (\n\t\"role_id\" uuid NOT NULL,\n\t\"permission\" text NOT NULL,\n\tCONSTRAINT \"role_permissions_role_id_permission_pk\" PRIMARY KEY(\"role_id\",\"permission\")\n);\n",
        "\nCREATE TABLE \"roles\" (\n\t\"id\" uuid PRIMARY KEY NOT NULL,\n\t\"key\" text NOT NULL,\n\t\"name\" text NOT NULL,\n\t\"name_key\" text NOT NULL,\n\t\"description\" text,\n\t\"is_built_in\" boolean NOT NULL,\n\t\"created_at\" timestamp (3) with time zone NOT NULL,\n\t\"updated_at\" timestamp (3) with time zone NOT NULL\n);\n",
        "\nCREATE INDEX \"role_permissions_permission\" ON \"role_permissions\" USING btree (\"permission\");",
        "\nCREATE UNIQUE INDEX \"roles_key_unique\" ON \"roles\" USING btree (\"key\");",
        "\nCREATE UNIQUE INDEX \"roles_name_key_unique\" ON \"roles\" USING btree (\"name_key\");",
        "\nCREATE INDEX \"users_status_role\" ON \"users\" USING btree (\"status\",\"role\");",
        "\nINSERT INTO \"roles\" (\"id\",\"key\",\"name\",\"name_key\",\"description\",\"is_built_in\",\"created_at\",\"updated_at\") VALUES\n\t('01900000-0000-7000-8000-000000000001','admin','Admin','admin',NULL,true,'1970-01-01T00:00:00.000Z','1970-01-01T00:00:00.000Z'),\n\t('01900000-0000-7000-8000-000000000002','designer','Designer','designer',NULL,true,'1970-01-01T00:00:00.000Z','1970-01-01T00:00:00.000Z'),\n\t('01900000-0000-7000-8000-000000000003','editor','Editor','editor',NULL,true,'1970-01-01T00:00:00.000Z','1970-01-01T00:00:00.000Z'),\n\t('01900000-0000-7000-8000-000000000004','author','Author','author',NULL,true,'1970-01-01T00:00:00.000Z','1970-01-01T00:00:00.000Z');",
        "\nINSERT INTO \"role_permissions\" (\"role_id\",\"permission\") VALUES\n\t('01900000-0000-7000-8000-000000000001','users.manage'),\n\t('01900000-0000-7000-8000-000000000001','site.manage'),\n\t('01900000-0000-7000-8000-000000000001','extensions.manage'),\n\t('01900000-0000-7000-8000-000000000001','design.manage'),\n\t('01900000-0000-7000-8000-000000000001','content.types.manage'),\n\t('01900000-0000-7000-8000-000000000001','content.write'),\n\t('01900000-0000-7000-8000-000000000001','content.write.own'),\n\t('01900000-0000-7000-8000-000000000001','content.publish'),\n\t('01900000-0000-7000-8000-000000000001','content.publish.own'),\n\t('01900000-0000-7000-8000-000000000001','media.manage'),\n\t('01900000-0000-7000-8000-000000000001','engagement.moderate'),\n\t('01900000-0000-7000-8000-000000000001','insights.read'),\n\t('01900000-0000-7000-8000-000000000001','audit.read'),\n\t('01900000-0000-7000-8000-000000000002','design.manage'),\n\t('01900000-0000-7000-8000-000000000002','content.write'),\n\t('01900000-0000-7000-8000-000000000002','content.publish'),\n\t('01900000-0000-7000-8000-000000000002','media.manage'),\n\t('01900000-0000-7000-8000-000000000003','content.write'),\n\t('01900000-0000-7000-8000-000000000003','content.publish'),\n\t('01900000-0000-7000-8000-000000000003','media.manage'),\n\t('01900000-0000-7000-8000-000000000003','engagement.moderate'),\n\t('01900000-0000-7000-8000-000000000004','content.write.own'),\n\t('01900000-0000-7000-8000-000000000004','content.publish.own'),\n\t('01900000-0000-7000-8000-000000000004','media.manage');"
      ]
    }
  ]
};
