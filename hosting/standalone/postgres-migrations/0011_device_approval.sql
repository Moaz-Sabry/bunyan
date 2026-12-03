ALTER TABLE bunyan.account_devices ADD COLUMN IF NOT EXISTS approval_status text NOT NULL DEFAULT 'pending';
--> statement-breakpoint
ALTER TABLE bunyan.account_devices ADD COLUMN IF NOT EXISTS approval_version bigint NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE bunyan.account_devices ADD COLUMN IF NOT EXISTS requested_at text;
--> statement-breakpoint
ALTER TABLE bunyan.account_devices ADD COLUMN IF NOT EXISTS decided_at text;
--> statement-breakpoint
ALTER TABLE bunyan.account_devices ADD COLUMN IF NOT EXISTS decided_by text;
--> statement-breakpoint
ALTER TABLE bunyan.project_sessions ADD COLUMN IF NOT EXISTS device_id text;
--> statement-breakpoint
-- New inserts, including those made by the prior deployment during rollout, are
-- never grandfathered. Only rows present at the first atomic migration are.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='bunyan' AND table_name='project_sessions' AND column_name='device_required') THEN
  ALTER TABLE bunyan.project_sessions ADD COLUMN device_required boolean NOT NULL DEFAULT true;
  UPDATE bunyan.project_sessions SET device_required=false;
 END IF;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS account_devices_approval ON bunyan.account_devices(approval_status,requested_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS project_sessions_device ON bunyan.project_sessions(device_id);
