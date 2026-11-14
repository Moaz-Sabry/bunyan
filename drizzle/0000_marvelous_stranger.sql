CREATE TABLE `entries` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`date` text NOT NULL,
	`amount` integer NOT NULL,
	`category` text NOT NULL,
	`party` text NOT NULL,
	`description` text NOT NULL,
	`method` text NOT NULL,
	`ref` text NOT NULL
);
