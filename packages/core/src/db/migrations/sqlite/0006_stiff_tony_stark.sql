CREATE TABLE `role_permissions` (
	`role_id` text NOT NULL,
	`permission` text NOT NULL,
	PRIMARY KEY(`role_id`, `permission`)
);
--> statement-breakpoint
CREATE INDEX `role_permissions_permission` ON `role_permissions` (`permission`);--> statement-breakpoint
CREATE TABLE `roles` (
	`id` text PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`description` text,
	`is_built_in` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `roles_key_unique` ON `roles` (`key`);--> statement-breakpoint
CREATE UNIQUE INDEX `roles_name_key_unique` ON `roles` (`name_key`);--> statement-breakpoint
CREATE INDEX `users_status_role` ON `users` (`status`,`role`);--> statement-breakpoint
INSERT INTO `roles` (`id`,`key`,`name`,`name_key`,`description`,`is_built_in`,`created_at`,`updated_at`) VALUES
	('01900000-0000-7000-8000-000000000001','admin','Admin','admin',NULL,1,0,0),
	('01900000-0000-7000-8000-000000000002','designer','Designer','designer',NULL,1,0,0),
	('01900000-0000-7000-8000-000000000003','editor','Editor','editor',NULL,1,0,0),
	('01900000-0000-7000-8000-000000000004','author','Author','author',NULL,1,0,0);--> statement-breakpoint
INSERT INTO `role_permissions` (`role_id`,`permission`) VALUES
	('01900000-0000-7000-8000-000000000001','users.manage'),
	('01900000-0000-7000-8000-000000000001','site.manage'),
	('01900000-0000-7000-8000-000000000001','extensions.manage'),
	('01900000-0000-7000-8000-000000000001','design.manage'),
	('01900000-0000-7000-8000-000000000001','content.types.manage'),
	('01900000-0000-7000-8000-000000000001','content.write'),
	('01900000-0000-7000-8000-000000000001','content.write.own'),
	('01900000-0000-7000-8000-000000000001','content.publish'),
	('01900000-0000-7000-8000-000000000001','content.publish.own'),
	('01900000-0000-7000-8000-000000000001','media.manage'),
	('01900000-0000-7000-8000-000000000001','engagement.moderate'),
	('01900000-0000-7000-8000-000000000001','insights.read'),
	('01900000-0000-7000-8000-000000000001','audit.read'),
	('01900000-0000-7000-8000-000000000002','design.manage'),
	('01900000-0000-7000-8000-000000000002','content.write'),
	('01900000-0000-7000-8000-000000000002','content.publish'),
	('01900000-0000-7000-8000-000000000002','media.manage'),
	('01900000-0000-7000-8000-000000000003','content.write'),
	('01900000-0000-7000-8000-000000000003','content.publish'),
	('01900000-0000-7000-8000-000000000003','media.manage'),
	('01900000-0000-7000-8000-000000000003','engagement.moderate'),
	('01900000-0000-7000-8000-000000000004','content.write.own'),
	('01900000-0000-7000-8000-000000000004','content.publish.own'),
	('01900000-0000-7000-8000-000000000004','media.manage');