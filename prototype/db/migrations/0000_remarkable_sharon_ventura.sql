CREATE TABLE `image` (
	`id` text PRIMARY KEY NOT NULL,
	`original_path` text NOT NULL,
	`width` integer,
	`height` integer,
	`status` text NOT NULL,
	`error` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `job` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`payload` text NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`run_after` text NOT NULL,
	`locked_until` text,
	`status` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `job_status_run_after` ON `job` (`status`,`run_after`);--> statement-breakpoint
CREATE TABLE `page` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`updated_at` text NOT NULL
);
