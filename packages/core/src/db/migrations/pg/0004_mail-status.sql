CREATE TABLE "mail_status" (
	"id" text PRIMARY KEY NOT NULL,
	"outcome" text NOT NULL,
	"error_code" text,
	"updated_at" timestamp (3) with time zone NOT NULL
);
