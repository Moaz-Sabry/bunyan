CREATE TABLE bunyan.project_notifications(id text PRIMARY KEY,entry_id text,type text NOT NULL,amount bigint NOT NULL,date text NOT NULL,description text NOT NULL,party text NOT NULL,version bigint NOT NULL,deleted boolean NOT NULL DEFAULT false,updated_at text NOT NULL);
--> statement-breakpoint
CREATE INDEX project_notifications_updated ON bunyan.project_notifications(updated_at);
--> statement-breakpoint
CREATE TABLE bunyan.push_subscriptions(id text PRIMARY KEY,user_id text NOT NULL,session_hash text NOT NULL,endpoint text NOT NULL,p256dh text NOT NULL,auth text NOT NULL,created_at text NOT NULL);
--> statement-breakpoint
CREATE INDEX push_subscriptions_user ON bunyan.push_subscriptions(user_id);
--> statement-breakpoint
CREATE TABLE bunyan.push_deliveries(id text PRIMARY KEY,notification_id text NOT NULL,subscription_id text NOT NULL,version bigint NOT NULL,delivered_version bigint NOT NULL DEFAULT 0,claimed_until bigint NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE INDEX push_deliveries_subscription ON bunyan.push_deliveries(subscription_id);
--> statement-breakpoint
CREATE FUNCTION bunyan.entry_notification() RETURNS trigger LANGUAGE plpgsql SET search_path=bunyan,pg_catalog AS $$
DECLARE item entries; gone boolean; clock text;
BEGIN
 IF current_setting('bunyan.importing',true)='yes' THEN RETURN NULL; END IF;
 IF TG_OP='UPDATE' AND ROW(NEW.type,NEW.date,NEW.amount,NEW.category,NEW.party,NEW.description,NEW.method,NEW.ref,NEW.deleted_at) IS NOT DISTINCT FROM ROW(OLD.type,OLD.date,OLD.amount,OLD.category,OLD.party,OLD.description,OLD.method,OLD.ref,OLD.deleted_at) THEN RETURN NULL; END IF;
 IF TG_OP='DELETE' THEN item:=OLD;gone:=true;ELSE item:=NEW;gone:=NEW.deleted_at IS NOT NULL;END IF;
 clock:=to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
 IF item.type NOT IN('income','expense') THEN
  UPDATE project_notifications SET deleted=true,version=version+1,updated_at=clock WHERE id='entry:'||item.id AND NOT deleted;
  RETURN NULL;
 END IF;
 IF gone THEN
  UPDATE project_notifications SET deleted=true,version=version+1,updated_at=clock WHERE id='entry:'||item.id AND NOT deleted;
 ELSE
  INSERT INTO project_notifications(id,entry_id,type,amount,date,description,party,version,deleted,updated_at) VALUES('entry:'||item.id,item.id,item.type,item.amount,item.date,item.description,item.party,1,false,clock)
  ON CONFLICT(id) DO UPDATE SET type=EXCLUDED.type,amount=EXCLUDED.amount,date=EXCLUDED.date,description=EXCLUDED.description,party=EXCLUDED.party,version=project_notifications.version+1,deleted=false,updated_at=EXCLUDED.updated_at;
 END IF;
 RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER notification_entry AFTER INSERT OR UPDATE OR DELETE ON bunyan.entries FOR EACH ROW EXECUTE FUNCTION bunyan.entry_notification();
--> statement-breakpoint
CREATE FUNCTION bunyan.cash_notification() RETURNS trigger LANGUAGE plpgsql SET search_path=bunyan,pg_catalog AS $$
DECLARE balance bigint;gone boolean;clock text;
BEGIN
 IF current_setting('bunyan.importing',true)='yes' THEN RETURN NULL;END IF;
 -- Serializes concurrent threshold calculations after the ledger revision lock.
 PERFORM 1 FROM ledger_state WHERE id=1 FOR UPDATE;
 SELECT COALESCE(sum(CASE WHEN type IN('income','opening') THEN amount WHEN type='expense' AND method NOT IN('مدفوع سابقًا قبل الرصيد الافتتاحي','مدفوع خارج رصيد المشروع') THEN -amount ELSE 0 END),0) INTO balance FROM entries WHERE deleted_at IS NULL;
 gone:=balance>=500000;clock:=to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
 INSERT INTO project_notifications(id,entry_id,type,amount,date,description,party,version,deleted,updated_at) VALUES('cash-low',NULL,'low_balance',balance,'','','',1,gone,clock)
 ON CONFLICT(id) DO UPDATE SET amount=EXCLUDED.amount,deleted=EXCLUDED.deleted,version=CASE WHEN project_notifications.deleted<>EXCLUDED.deleted THEN project_notifications.version+1 ELSE project_notifications.version END,updated_at=CASE WHEN project_notifications.deleted<>EXCLUDED.deleted THEN EXCLUDED.updated_at ELSE project_notifications.updated_at END;
 RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER notification_cash AFTER INSERT OR UPDATE OR DELETE ON bunyan.entries FOR EACH STATEMENT EXECUTE FUNCTION bunyan.cash_notification();
--> statement-breakpoint
-- Current low balance is visible immediately; historical entries are not replayed.
INSERT INTO bunyan.project_notifications(id,entry_id,type,amount,date,description,party,version,deleted,updated_at)
SELECT 'cash-low',NULL,'low_balance',balance,'','','',1,balance>=500000,to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') FROM (SELECT COALESCE(sum(CASE WHEN type IN('income','opening') THEN amount WHEN type='expense' AND method NOT IN('مدفوع سابقًا قبل الرصيد الافتتاحي','مدفوع خارج رصيد المشروع') THEN -amount ELSE 0 END),0) balance FROM bunyan.entries WHERE deleted_at IS NULL) cash;
