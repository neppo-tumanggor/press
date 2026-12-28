CREATE TABLE `mail_status` (
	`id` text PRIMARY KEY NOT NULL,
	`outcome` text NOT NULL,
	`error_code` text,
	`updated_at` integer NOT NULL
);
