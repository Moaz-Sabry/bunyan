ALTER TABLE bunyan.account_devices ADD COLUMN IF NOT EXISTS city text;
--> statement-breakpoint
ALTER TABLE bunyan.account_devices ADD COLUMN IF NOT EXISTS country text;
--> statement-breakpoint
ALTER TABLE bunyan.account_devices ADD COLUMN IF NOT EXISTS ip text;
