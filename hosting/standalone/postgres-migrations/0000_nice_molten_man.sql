CREATE SCHEMA IF NOT EXISTS "bunyan";
--> statement-breakpoint
CREATE TABLE "bunyan"."attachments" (
	"id" text PRIMARY KEY NOT NULL,
	"entry_id" text NOT NULL,
	"object_key" text NOT NULL,
	"name" text NOT NULL,
	"mime" text NOT NULL,
	"size" bigint NOT NULL,
	CONSTRAINT "attachments_object_key_unique" UNIQUE("object_key")
);
--> statement-breakpoint
CREATE TABLE "bunyan"."audit_events" (
	"id" text PRIMARY KEY NOT NULL,
	"entry_id" text NOT NULL,
	"action" text NOT NULL,
	"actor_id" text,
	"metadata_json" text,
	"occurred_at" text NOT NULL,
	"actor_name" text NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"before_json" text,
	"after_json" text
);
--> statement-breakpoint
CREATE TABLE "bunyan"."catalog_items" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"deleted_at" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bunyan"."contractor_agreements" (
	"id" text PRIMARY KEY NOT NULL,
	"party" text NOT NULL,
	"work_item" text NOT NULL,
	"kind" text NOT NULL,
	"agreed" bigint NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"version" bigint DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bunyan"."custom_items" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "custom_items_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "bunyan"."entries" (
	"created_by" text,
	"created_by_id" text,
	"duplicate_key" text DEFAULT '' NOT NULL,
	"duplicate_override" bigint DEFAULT 0 NOT NULL,
	"id" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"date" text NOT NULL,
	"time" text,
	"amount" bigint NOT NULL,
	"category" text NOT NULL,
	"party" text NOT NULL,
	"agreement_id" text,
	"payment_allocations" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"payment_id" text,
	"reference" text,
	"review_status" text DEFAULT 'pending' NOT NULL,
	"reviewed_at" text,
	"reviewed_by" text,
	"created_at" text,
	"updated_at" text,
	"updated_by" text,
	"change_reason" text DEFAULT '' NOT NULL,
	"version" bigint DEFAULT 0 NOT NULL,
	"deleted_at" text,
	"description" text NOT NULL,
	"method" text NOT NULL,
	"ref" text NOT NULL,
	CONSTRAINT "entries_reference_unique" UNIQUE("reference")
);
--> statement-breakpoint
CREATE TABLE "bunyan"."entry_comments" (
	"id" text PRIMARY KEY NOT NULL,
	"entry_id" text NOT NULL,
	"body" text NOT NULL,
	"author_role" text NOT NULL,
	"author_name" text NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bunyan"."entry_references" (
	"seq" bigserial PRIMARY KEY NOT NULL,
	"entry_id" text NOT NULL,
	CONSTRAINT "entry_references_entry_id_unique" UNIQUE("entry_id")
);
--> statement-breakpoint
CREATE TABLE "bunyan"."legacy_owner_access" (
	"id" bigint PRIMARY KEY NOT NULL,
	"name" text DEFAULT 'المالك' NOT NULL,
	"can_add" boolean DEFAULT true NOT NULL,
	"can_edit" boolean DEFAULT true NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bunyan"."named_admin_password" (
	"id" bigint PRIMARY KEY NOT NULL,
	"salt" text NOT NULL,
	"password_hash" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bunyan"."project_lock" (
	"id" bigint PRIMARY KEY NOT NULL,
	"salt" text NOT NULL,
	"password_hash" text NOT NULL,
	"failures" bigint DEFAULT 0 NOT NULL,
	"locked_until" bigint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bunyan"."project_sessions" (
	"user_id" text,
	"token_hash" text PRIMARY KEY NOT NULL,
	"expires" bigint NOT NULL,
	"role" text DEFAULT 'admin' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bunyan"."project_users" (
	"id" text PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"name" text NOT NULL,
	"salt" text NOT NULL,
	"password_hash" text NOT NULL,
	"can_add" boolean DEFAULT false NOT NULL,
	"can_edit" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"failures" bigint DEFAULT 0 NOT NULL,
	"locked_until" bigint DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "project_users_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "bunyan"."viewer_attempts" (
	"id" bigint PRIMARY KEY NOT NULL,
	"failures" bigint DEFAULT 0 NOT NULL,
	"locked_until" bigint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bunyan"."work_budgets" (
	"work_item" text PRIMARY KEY NOT NULL,
	"labor" bigint NOT NULL,
	"materials" bigint NOT NULL,
	"version" bigint DEFAULT 0 NOT NULL,
	"updated_at" text NOT NULL,
	"updated_by" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bunyan"."attachments" ADD CONSTRAINT "attachments_entry_id_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "bunyan"."entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bunyan"."entries" ADD CONSTRAINT "entries_agreement_id_contractor_agreements_id_fk" FOREIGN KEY ("agreement_id") REFERENCES "bunyan"."contractor_agreements"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bunyan"."entries" ADD CONSTRAINT "entries_payment_id_entries_id_fk" FOREIGN KEY ("payment_id") REFERENCES "bunyan"."entries"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bunyan"."entry_comments" ADD CONSTRAINT "entry_comments_entry_id_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "bunyan"."entries"("id") ON DELETE cascade ON UPDATE no action;
