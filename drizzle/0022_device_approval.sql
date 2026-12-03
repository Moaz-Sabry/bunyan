ALTER TABLE account_devices ADD COLUMN approval_status text NOT NULL DEFAULT 'pending';
--> statement-breakpoint
ALTER TABLE account_devices ADD COLUMN approval_version integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE account_devices ADD COLUMN requested_at text;
--> statement-breakpoint
ALTER TABLE account_devices ADD COLUMN decided_at text;
--> statement-breakpoint
ALTER TABLE account_devices ADD COLUMN decided_by text;
--> statement-breakpoint
ALTER TABLE project_sessions ADD COLUMN device_id text;
--> statement-breakpoint
ALTER TABLE project_sessions ADD COLUMN device_required integer NOT NULL DEFAULT 1;
--> statement-breakpoint
UPDATE project_sessions SET device_required=0;
--> statement-breakpoint
CREATE INDEX account_devices_approval ON account_devices(approval_status,requested_at);
--> statement-breakpoint
CREATE INDEX project_sessions_device ON project_sessions(device_id);
