CREATE TABLE login_buckets(key text PRIMARY KEY NOT NULL,attempts integer NOT NULL,started_at integer NOT NULL);
--> statement-breakpoint
CREATE INDEX login_buckets_expiry ON login_buckets(started_at);
--> statement-breakpoint
CREATE TABLE account_credentials(subject text PRIMARY KEY NOT NULL,salt text NOT NULL,password_hash text NOT NULL,configuration text NOT NULL);
--> statement-breakpoint
CREATE TABLE ledger_state(id integer PRIMARY KEY NOT NULL,revision integer NOT NULL);
--> statement-breakpoint
INSERT INTO ledger_state(id,revision) VALUES(1,0);
--> statement-breakpoint
CREATE TABLE reference_counter(id integer PRIMARY KEY NOT NULL,next_value integer NOT NULL);
--> statement-breakpoint
INSERT INTO reference_counter(id,next_value) SELECT 1,COALESCE(max(seq),0)+1 FROM entry_references;
--> statement-breakpoint
CREATE TRIGGER ledger_revision_insert AFTER INSERT ON entries BEGIN UPDATE ledger_state SET revision=revision+1 WHERE id=1;END;
--> statement-breakpoint
CREATE TRIGGER ledger_revision_update AFTER UPDATE ON entries BEGIN UPDATE ledger_state SET revision=revision+1 WHERE id=1;END;
--> statement-breakpoint
CREATE TRIGGER ledger_revision_delete AFTER DELETE ON entries BEGIN UPDATE ledger_state SET revision=revision+1 WHERE id=1;END;
--> statement-breakpoint
CREATE INDEX entries_duplicate_candidates ON entries(amount,category,date) WHERE type='expense' AND deleted_at IS NULL;
--> statement-breakpoint
CREATE INDEX audit_user_actions ON audit_events(entry_id,action);
