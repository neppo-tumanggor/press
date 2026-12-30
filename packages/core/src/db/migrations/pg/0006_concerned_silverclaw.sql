CREATE TABLE "role_permissions" (
	"role_id" uuid NOT NULL,
	"permission" text NOT NULL,
	CONSTRAINT "role_permissions_role_id_permission_pk" PRIMARY KEY("role_id","permission")
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"name_key" text NOT NULL,
	"description" text,
	"is_built_in" boolean NOT NULL,
	"created_at" timestamp (3) with time zone NOT NULL,
	"updated_at" timestamp (3) with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "role_permissions_permission" ON "role_permissions" USING btree ("permission");--> statement-breakpoint
CREATE UNIQUE INDEX "roles_key_unique" ON "roles" USING btree ("key");--> statement-breakpoint
CREATE UNIQUE INDEX "roles_name_key_unique" ON "roles" USING btree ("name_key");--> statement-breakpoint
CREATE INDEX "users_status_role" ON "users" USING btree ("status","role");--> statement-breakpoint
INSERT INTO "roles" ("id","key","name","name_key","description","is_built_in","created_at","updated_at") VALUES
	('01900000-0000-7000-8000-000000000001','admin','Admin','admin',NULL,true,'1970-01-01T00:00:00.000Z','1970-01-01T00:00:00.000Z'),
	('01900000-0000-7000-8000-000000000002','designer','Designer','designer',NULL,true,'1970-01-01T00:00:00.000Z','1970-01-01T00:00:00.000Z'),
	('01900000-0000-7000-8000-000000000003','editor','Editor','editor',NULL,true,'1970-01-01T00:00:00.000Z','1970-01-01T00:00:00.000Z'),
	('01900000-0000-7000-8000-000000000004','author','Author','author',NULL,true,'1970-01-01T00:00:00.000Z','1970-01-01T00:00:00.000Z');--> statement-breakpoint
INSERT INTO "role_permissions" ("role_id","permission") VALUES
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