CREATE TABLE `viewer_attempts` (
	`id` integer PRIMARY KEY NOT NULL,
	`failures` integer DEFAULT 0 NOT NULL,
	`locked_until` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE `project_sessions` ADD `role` text DEFAULT 'admin' NOT NULL;