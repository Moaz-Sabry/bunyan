CREATE TABLE bunyan.login_buckets(key text PRIMARY KEY NOT NULL,attempts bigint NOT NULL,started_at bigint NOT NULL);
--> statement-breakpoint
CREATE INDEX login_buckets_expiry ON bunyan.login_buckets(started_at);
--> statement-breakpoint
CREATE TABLE bunyan.account_credentials(subject text PRIMARY KEY NOT NULL,salt text NOT NULL,password_hash text NOT NULL,configuration text NOT NULL);
--> statement-breakpoint
CREATE TABLE bunyan.ledger_state(id bigint PRIMARY KEY NOT NULL,revision bigint NOT NULL);
--> statement-breakpoint
INSERT INTO bunyan.ledger_state(id,revision) VALUES(1,0);
--> statement-breakpoint
CREATE TABLE bunyan.reference_counter(id bigint PRIMARY KEY NOT NULL,next_value bigint NOT NULL);
--> statement-breakpoint
INSERT INTO bunyan.reference_counter(id,next_value) SELECT 1,COALESCE(max(seq),0)+1 FROM bunyan.entry_references;
--> statement-breakpoint
CREATE FUNCTION bunyan.reserve_entry_reference() RETURNS trigger LANGUAGE plpgsql SET search_path=bunyan,pg_catalog AS $$ BEGIN IF current_setting('bunyan.importing',true)='yes' THEN RETURN NEW; END IF; UPDATE reference_counter SET next_value=GREATEST(next_value,(SELECT COALESCE(max(seq),0)+1 FROM entry_references))+1 WHERE id=1 RETURNING next_value-1 INTO NEW.seq; RETURN NEW; END $$;
--> statement-breakpoint
CREATE TRIGGER reserve_entry_reference BEFORE INSERT ON bunyan.entry_references FOR EACH ROW EXECUTE FUNCTION bunyan.reserve_entry_reference();
--> statement-breakpoint
CREATE FUNCTION bunyan.bump_ledger_revision() RETURNS trigger LANGUAGE plpgsql SET search_path=bunyan,pg_catalog AS $$ BEGIN UPDATE ledger_state SET revision=revision+1 WHERE id=1;RETURN NULL;END $$;
--> statement-breakpoint
CREATE TRIGGER ledger_revision AFTER INSERT OR UPDATE OR DELETE ON bunyan.entries FOR EACH STATEMENT EXECUTE FUNCTION bunyan.bump_ledger_revision();
--> statement-breakpoint
CREATE FUNCTION bunyan.normalize_party(value text) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT trim(regexp_replace(regexp_replace(translate(lower(trim(normalize(value,NFKC))),'أإآى','اااي'),'[ً-ٟـ]','','g'),'\s+',' ','g')) $$;
--> statement-breakpoint
CREATE INDEX entries_duplicate_candidates ON bunyan.entries(amount,category,date,bunyan.normalize_party(party)) WHERE type='expense' AND deleted_at IS NULL;
--> statement-breakpoint
CREATE INDEX audit_user_actions ON bunyan.audit_events(entry_id,action);
