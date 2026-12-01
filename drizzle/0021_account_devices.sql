CREATE TABLE `account_devices` (
 `id` text PRIMARY KEY NOT NULL,
 `user_id` text NOT NULL,
 `name` text NOT NULL,
 `device` text NOT NULL,
 `browser` text NOT NULL,
 `os` text NOT NULL,
 `model` text NOT NULL,
 `first_seen_at` text NOT NULL,
 `last_seen_at` text NOT NULL,
 `last_login_at` text,
 `last_login_method` text,
 `last_passkey_id` text,
 `permission` text DEFAULT 'unknown' NOT NULL,
 `permission_checked_at` text
);
--> statement-breakpoint
CREATE INDEX `account_devices_user_seen` ON `account_devices` (`user_id`,`last_seen_at`);
--> statement-breakpoint
ALTER TABLE `passkeys` ADD `device_id` text;
--> statement-breakpoint
ALTER TABLE `push_subscriptions` ADD `device_id` text;
