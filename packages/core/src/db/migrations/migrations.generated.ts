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
      "hash": "34ad8f2ebcae73c7e7b2128cefe206316fbfe78b890642d7dd938eb1f07c6bb1",
      "statements": [
        "CREATE TABLE `jobs` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`type` text NOT NULL,\n\t`status` text NOT NULL,\n\t`payload` text NOT NULL,\n\t`attempts` integer NOT NULL,\n\t`run_at` integer NOT NULL,\n\t`created_at` integer NOT NULL,\n\t`locked_until` integer,\n\t`last_error` text,\n\t`dedupe_key` text\n);\n",
        "\nCREATE INDEX `jobs_status_run_at` ON `jobs` (`status`,`run_at`);",
        "\nCREATE UNIQUE INDEX `jobs_dedupe_active` ON `jobs` (`dedupe_key`) WHERE \"jobs\".\"dedupe_key\" is not null and \"jobs\".\"status\" in ('pending', 'running');",
        "\nALTER TABLE `outbox` ADD `status` text DEFAULT 'pending' NOT NULL;",
        "\nALTER TABLE `outbox` ADD `attempts` integer DEFAULT 0 NOT NULL;",
        "\nALTER TABLE `outbox` ADD `locked_until` integer;",
        "\nALTER TABLE `outbox` ADD `last_error` text;",
        "\nALTER TABLE `outbox` ADD `run_at` integer DEFAULT 0 NOT NULL;",
        "\nUPDATE `outbox` SET `run_at` = `occurred_at`;"
      ]
    },
    {
      "name": "0002_mail-settings",
      "hash": "cac7212092769a9a6a8cc13d4e51757b0ba2ea59ca3eb6d52a6ef389a58e396a",
      "statements": [
        "CREATE TABLE `settings` (\n\t`key` text PRIMARY KEY NOT NULL,\n\t`value` text NOT NULL,\n\t`updated_at` integer NOT NULL\n);\n"
      ]
    },
    {
      "name": "0003_mail-send",
      "hash": "5147aab2a3f0b5926b2dc3d251e44a86355738296dfeda5a61c27ee4a32afb31",
      "statements": [
        "CREATE TABLE `email_sends` (\n\t`job_id` text PRIMARY KEY NOT NULL,\n\t`sent_at` integer NOT NULL\n);\n"
      ]
    },
    {
      "name": "0004_mail-status",
      "hash": "42f5fb1a1e9bf6d1a4308047d32cc898a1a6ffb12cbb2c3a19c4800f6996c8f8",
      "statements": [
        "CREATE TABLE `mail_status` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`outcome` text NOT NULL,\n\t`error_code` text,\n\t`updated_at` integer NOT NULL\n);\n"
      ]
    },
    {
      "name": "0005_add-identity",
      "hash": "6a0e227395225c485bd8fd22fe5ee4e16fb47ae0bc7fd1acbda724b17181e4c1",
      "statements": [
        "CREATE TABLE `invitations` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`email` text NOT NULL,\n\t`role` text NOT NULL,\n\t`token_hash` text NOT NULL,\n\t`invited_by` text NOT NULL,\n\t`expires_at` integer NOT NULL,\n\t`accepted_at` integer,\n\t`created_at` integer NOT NULL\n);\n",
        "\nCREATE UNIQUE INDEX `invitations_token_hash_unique` ON `invitations` (`token_hash`);",
        "\nCREATE INDEX `invitations_email` ON `invitations` (`email`);",
        "\nCREATE TABLE `login_attempts` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`scope` text NOT NULL,\n\t`key` text NOT NULL,\n\t`attempted_at` integer NOT NULL\n);\n",
        "\nCREATE INDEX `login_attempts_scope_key_at` ON `login_attempts` (`scope`,`key`,`attempted_at`);",
        "\nCREATE TABLE `password_resets` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`user_id` text NOT NULL,\n\t`token_hash` text NOT NULL,\n\t`expires_at` integer NOT NULL,\n\t`used_at` integer,\n\t`created_at` integer NOT NULL\n);\n",
        "\nCREATE UNIQUE INDEX `password_resets_token_hash_unique` ON `password_resets` (`token_hash`);",
        "\nCREATE INDEX `password_resets_user_id` ON `password_resets` (`user_id`);",
        "\nCREATE TABLE `sessions` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`user_id` text NOT NULL,\n\t`token_hash` text NOT NULL,\n\t`expires_at` integer NOT NULL,\n\t`created_at` integer NOT NULL\n);\n",
        "\nCREATE UNIQUE INDEX `sessions_token_hash_unique` ON `sessions` (`token_hash`);",
        "\nCREATE INDEX `sessions_user_id` ON `sessions` (`user_id`);",
        "\nCREATE TABLE `setup_codes` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`code_hash` text NOT NULL,\n\t`used_at` integer,\n\t`created_at` integer NOT NULL\n);\n",
        "\nCREATE TABLE `users` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`email` text NOT NULL,\n\t`name` text NOT NULL,\n\t`password_hash` text NOT NULL,\n\t`role` text NOT NULL,\n\t`status` text NOT NULL,\n\t`locale` text NOT NULL,\n\t`created_at` integer NOT NULL,\n\t`updated_at` integer NOT NULL\n);\n",
        "\nCREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);"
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
    },
    {
      "name": "0007_add-two-factor",
      "hash": "26ecfcd68729a81d166dc0981c26372180bac0b1c0f0183bcff78aa1f29d5798",
      "statements": [
        "CREATE TABLE `two_factor` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`user_id` text NOT NULL,\n\t`secret_encrypted` text NOT NULL,\n\t`confirmed_at` integer,\n\t`setup_expires_at` integer,\n\t`last_used_step` integer,\n\t`created_at` integer NOT NULL,\n\t`updated_at` integer NOT NULL\n);\n",
        "\nCREATE UNIQUE INDEX `two_factor_user_id_unique` ON `two_factor` (`user_id`);",
        "\nCREATE TABLE `two_factor_challenges` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`user_id` text NOT NULL,\n\t`purpose` text NOT NULL,\n\t`token_hash` text NOT NULL,\n\t`attempts` integer DEFAULT 0 NOT NULL,\n\t`expires_at` integer NOT NULL,\n\t`created_at` integer NOT NULL\n);\n",
        "\nCREATE UNIQUE INDEX `two_factor_challenges_token_hash_unique` ON `two_factor_challenges` (`token_hash`);",
        "\nCREATE INDEX `two_factor_challenges_user_id` ON `two_factor_challenges` (`user_id`);",
        "\nCREATE INDEX `two_factor_challenges_expires_at` ON `two_factor_challenges` (`expires_at`);",
        "\nCREATE TABLE `two_factor_policy` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`require_two_factor` integer DEFAULT false NOT NULL,\n\t`updated_by` text,\n\t`updated_at` integer NOT NULL\n);\n",
        "\nCREATE TABLE `two_factor_recovery_codes` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`user_id` text NOT NULL,\n\t`code_hash` text NOT NULL,\n\t`used_at` integer,\n\t`created_at` integer NOT NULL\n);\n",
        "\nCREATE INDEX `two_factor_recovery_codes_user_used` ON `two_factor_recovery_codes` (`user_id`,`used_at`);"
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
      "hash": "7524773bbd757a4772e9c8593892f2f3669e9f45796237e20775518f0516f5cb",
      "statements": [
        "CREATE TABLE \"jobs\" (\n\t\"id\" uuid PRIMARY KEY NOT NULL,\n\t\"type\" text NOT NULL,\n\t\"status\" text NOT NULL,\n\t\"payload\" jsonb NOT NULL,\n\t\"attempts\" integer NOT NULL,\n\t\"run_at\" timestamp (3) with time zone NOT NULL,\n\t\"created_at\" timestamp (3) with time zone NOT NULL,\n\t\"locked_until\" timestamp (3) with time zone,\n\t\"last_error\" text,\n\t\"dedupe_key\" text\n);\n",
        "\nALTER TABLE \"outbox\" ADD COLUMN \"status\" text DEFAULT 'pending' NOT NULL;",
        "\nALTER TABLE \"outbox\" ADD COLUMN \"attempts\" integer DEFAULT 0 NOT NULL;",
        "\nALTER TABLE \"outbox\" ADD COLUMN \"locked_until\" timestamp (3) with time zone;",
        "\nALTER TABLE \"outbox\" ADD COLUMN \"last_error\" text;",
        "\nALTER TABLE \"outbox\" ADD COLUMN \"run_at\" timestamp (3) with time zone DEFAULT '1970-01-01 00:00:00+00' NOT NULL;",
        "\nUPDATE \"outbox\" SET \"run_at\" = \"occurred_at\";",
        "\nCREATE INDEX \"jobs_status_run_at\" ON \"jobs\" USING btree (\"status\",\"run_at\");",
        "\nCREATE UNIQUE INDEX \"jobs_dedupe_active\" ON \"jobs\" USING btree (\"dedupe_key\") WHERE \"jobs\".\"dedupe_key\" is not null and \"jobs\".\"status\" in ('pending', 'running');"
      ]
    },
    {
      "name": "0002_mail-settings",
      "hash": "100339c3ee200f965fc396a47b1929daac477b90d67899ac9f25dcdce12cd20e",
      "statements": [
        "CREATE TABLE \"settings\" (\n\t\"key\" text PRIMARY KEY NOT NULL,\n\t\"value\" text NOT NULL,\n\t\"updated_at\" timestamp (3) with time zone NOT NULL\n);\n"
      ]
    },
    {
      "name": "0003_mail-send",
      "hash": "1dc098dab43f0933dbb10226146f3de3013ea0086094f598bee6429ac689a9e3",
      "statements": [
        "CREATE TABLE \"email_sends\" (\n\t\"job_id\" uuid PRIMARY KEY NOT NULL,\n\t\"sent_at\" timestamp (3) with time zone NOT NULL\n);\n"
      ]
    },
    {
      "name": "0004_mail-status",
      "hash": "b70867869f4ee29c05fb3f5babf7e4adbc1331b1aff0378df35441165ad919a3",
      "statements": [
        "CREATE TABLE \"mail_status\" (\n\t\"id\" text PRIMARY KEY NOT NULL,\n\t\"outcome\" text NOT NULL,\n\t\"error_code\" text,\n\t\"updated_at\" timestamp (3) with time zone NOT NULL\n);\n"
      ]
    },
    {
      "name": "0005_add-identity",
      "hash": "45cb1972c5340eee640ede6853496af2994875edbbed25f10396c358837fb60c",
      "statements": [
        "CREATE TABLE \"invitations\" (\n\t\"id\" uuid PRIMARY KEY NOT NULL,\n\t\"email\" text NOT NULL,\n\t\"role\" text NOT NULL,\n\t\"token_hash\" text NOT NULL,\n\t\"invited_by\" uuid NOT NULL,\n\t\"expires_at\" timestamp (3) with time zone NOT NULL,\n\t\"accepted_at\" timestamp (3) with time zone,\n\t\"created_at\" timestamp (3) with time zone NOT NULL\n);\n",
        "\nCREATE TABLE \"login_attempts\" (\n\t\"id\" uuid PRIMARY KEY NOT NULL,\n\t\"scope\" text NOT NULL,\n\t\"key\" text NOT NULL,\n\t\"attempted_at\" timestamp (3) with time zone NOT NULL\n);\n",
        "\nCREATE TABLE \"password_resets\" (\n\t\"id\" uuid PRIMARY KEY NOT NULL,\n\t\"user_id\" uuid NOT NULL,\n\t\"token_hash\" text NOT NULL,\n\t\"expires_at\" timestamp (3) with time zone NOT NULL,\n\t\"used_at\" timestamp (3) with time zone,\n\t\"created_at\" timestamp (3) with time zone NOT NULL\n);\n",
        "\nCREATE TABLE \"sessions\" (\n\t\"id\" uuid PRIMARY KEY NOT NULL,\n\t\"user_id\" uuid NOT NULL,\n\t\"token_hash\" text NOT NULL,\n\t\"expires_at\" timestamp (3) with time zone NOT NULL,\n\t\"created_at\" timestamp (3) with time zone NOT NULL\n);\n",
        "\nCREATE TABLE \"setup_codes\" (\n\t\"id\" text PRIMARY KEY NOT NULL,\n\t\"code_hash\" text NOT NULL,\n\t\"used_at\" timestamp (3) with time zone,\n\t\"created_at\" timestamp (3) with time zone NOT NULL\n);\n",
        "\nCREATE TABLE \"users\" (\n\t\"id\" uuid PRIMARY KEY NOT NULL,\n\t\"email\" text NOT NULL,\n\t\"name\" text NOT NULL,\n\t\"password_hash\" text NOT NULL,\n\t\"role\" text NOT NULL,\n\t\"status\" text NOT NULL,\n\t\"locale\" text NOT NULL,\n\t\"created_at\" timestamp (3) with time zone NOT NULL,\n\t\"updated_at\" timestamp (3) with time zone NOT NULL\n);\n",
        "\nCREATE UNIQUE INDEX \"invitations_token_hash_unique\" ON \"invitations\" USING btree (\"token_hash\");",
        "\nCREATE INDEX \"invitations_email\" ON \"invitations\" USING btree (\"email\");",
        "\nCREATE INDEX \"login_attempts_scope_key_at\" ON \"login_attempts\" USING btree (\"scope\",\"key\",\"attempted_at\");",
        "\nCREATE UNIQUE INDEX \"password_resets_token_hash_unique\" ON \"password_resets\" USING btree (\"token_hash\");",
        "\nCREATE INDEX \"password_resets_user_id\" ON \"password_resets\" USING btree (\"user_id\");",
        "\nCREATE UNIQUE INDEX \"sessions_token_hash_unique\" ON \"sessions\" USING btree (\"token_hash\");",
        "\nCREATE INDEX \"sessions_user_id\" ON \"sessions\" USING btree (\"user_id\");",
        "\nCREATE UNIQUE INDEX \"users_email_unique\" ON \"users\" USING btree (\"email\");"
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
    },
    {
      "name": "0007_add-two-factor",
      "hash": "d61ea5c044e997984c81aa3789d58788c56b2c5ca04be448bafeaa31ab15148e",
      "statements": [
        "CREATE TABLE \"two_factor\" (\n\t\"id\" uuid PRIMARY KEY NOT NULL,\n\t\"user_id\" uuid NOT NULL,\n\t\"secret_encrypted\" text NOT NULL,\n\t\"confirmed_at\" timestamp (3) with time zone,\n\t\"setup_expires_at\" timestamp (3) with time zone,\n\t\"last_used_step\" integer,\n\t\"created_at\" timestamp (3) with time zone NOT NULL,\n\t\"updated_at\" timestamp (3) with time zone NOT NULL\n);\n",
        "\nCREATE TABLE \"two_factor_challenges\" (\n\t\"id\" uuid PRIMARY KEY NOT NULL,\n\t\"user_id\" uuid NOT NULL,\n\t\"purpose\" text NOT NULL,\n\t\"token_hash\" text NOT NULL,\n\t\"attempts\" integer DEFAULT 0 NOT NULL,\n\t\"expires_at\" timestamp (3) with time zone NOT NULL,\n\t\"created_at\" timestamp (3) with time zone NOT NULL\n);\n",
        "\nCREATE TABLE \"two_factor_policy\" (\n\t\"id\" text PRIMARY KEY NOT NULL,\n\t\"require_two_factor\" boolean DEFAULT false NOT NULL,\n\t\"updated_by\" uuid,\n\t\"updated_at\" timestamp (3) with time zone NOT NULL\n);\n",
        "\nCREATE TABLE \"two_factor_recovery_codes\" (\n\t\"id\" uuid PRIMARY KEY NOT NULL,\n\t\"user_id\" uuid NOT NULL,\n\t\"code_hash\" text NOT NULL,\n\t\"used_at\" timestamp (3) with time zone,\n\t\"created_at\" timestamp (3) with time zone NOT NULL\n);\n",
        "\nCREATE UNIQUE INDEX \"two_factor_user_id_unique\" ON \"two_factor\" USING btree (\"user_id\");",
        "\nCREATE UNIQUE INDEX \"two_factor_challenges_token_hash_unique\" ON \"two_factor_challenges\" USING btree (\"token_hash\");",
        "\nCREATE INDEX \"two_factor_challenges_user_id\" ON \"two_factor_challenges\" USING btree (\"user_id\");",
        "\nCREATE INDEX \"two_factor_challenges_expires_at\" ON \"two_factor_challenges\" USING btree (\"expires_at\");",
        "\nCREATE INDEX \"two_factor_recovery_codes_user_used\" ON \"two_factor_recovery_codes\" USING btree (\"user_id\",\"used_at\");"
      ]
    }
  ]
};
