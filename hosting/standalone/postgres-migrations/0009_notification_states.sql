CREATE TABLE bunyan.notification_states(id text PRIMARY KEY,user_id text NOT NULL,notification_id text NOT NULL,read_version bigint NOT NULL DEFAULT 0,dismissed_version bigint NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE UNIQUE INDEX notification_states_user_notice ON bunyan.notification_states(user_id,notification_id);
