CREATE TABLE `legacy_owner_access` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text DEFAULT 'المالك' NOT NULL,
	`can_add` integer DEFAULT true NOT NULL,
	`can_edit` integer DEFAULT true NOT NULL,
	`active` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE `project_users` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`name` text NOT NULL,
	`salt` text NOT NULL,
	`password_hash` text NOT NULL,
	`can_add` integer DEFAULT false NOT NULL,
	`can_edit` integer DEFAULT false NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`failures` integer DEFAULT 0 NOT NULL,
	`locked_until` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `project_users_username_unique` ON `project_users` (`username`);--> statement-breakpoint
ALTER TABLE `entries` ADD `created_by` text;--> statement-breakpoint
ALTER TABLE `entries` ADD `created_by_id` text;--> statement-breakpoint
ALTER TABLE `entries` ADD `duplicate_key` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `entries` ADD `duplicate_override` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `project_sessions` ADD `user_id` text;
--> statement-breakpoint
CREATE TRIGGER entries_duplicate_insert_guard BEFORE INSERT ON entries
WHEN NEW.type='expense' AND NEW.deleted_at IS NULL AND NEW.duplicate_override=0 AND NEW.duplicate_key!='' AND EXISTS(
 SELECT 1 FROM entries e WHERE e.id!=NEW.id AND e.deleted_at IS NULL AND e.type='expense' AND (
 e.duplicate_key=NEW.duplicate_key OR (e.amount=NEW.amount AND e.date=NEW.date AND e.category=NEW.category AND lower(trim(e.party))=lower(trim(NEW.party)))
 )) BEGIN SELECT RAISE(ABORT,'DUPLICATE_EXPENSE'); END;
--> statement-breakpoint
CREATE TRIGGER entries_duplicate_update_guard BEFORE UPDATE ON entries
WHEN NEW.type='expense' AND NEW.deleted_at IS NULL AND NEW.duplicate_override=0 AND NEW.duplicate_key!='' AND (NEW.duplicate_key!=OLD.duplicate_key OR NEW.amount!=OLD.amount OR NEW.date!=OLD.date OR NEW.party!=OLD.party OR NEW.category!=OLD.category) AND EXISTS(
 SELECT 1 FROM entries e WHERE e.id!=NEW.id AND e.deleted_at IS NULL AND e.type='expense' AND (
 e.duplicate_key=NEW.duplicate_key OR (e.amount=NEW.amount AND e.date=NEW.date AND e.category=NEW.category AND lower(trim(e.party))=lower(trim(NEW.party)))
 )) BEGIN SELECT RAISE(ABORT,'DUPLICATE_EXPENSE'); END;
