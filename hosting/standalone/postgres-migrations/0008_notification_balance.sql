ALTER TABLE bunyan.project_notifications ADD COLUMN balance_after bigint;
--> statement-breakpoint
ALTER TABLE bunyan.project_notifications ADD COLUMN balance_pending boolean NOT NULL DEFAULT false;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION bunyan.entry_notification() RETURNS trigger LANGUAGE plpgsql SET search_path=bunyan,pg_catalog AS $$
DECLARE item entries; gone boolean; clock text;
BEGIN
 IF current_setting('bunyan.importing',true)='yes' THEN RETURN NULL; END IF;
 IF TG_OP='UPDATE' AND ROW(NEW.type,NEW.date,NEW.amount,NEW.category,NEW.party,NEW.description,NEW.method,NEW.ref,NEW.deleted_at) IS NOT DISTINCT FROM ROW(OLD.type,OLD.date,OLD.amount,OLD.category,OLD.party,OLD.description,OLD.method,OLD.ref,OLD.deleted_at) THEN RETURN NULL; END IF;
 IF TG_OP='DELETE' THEN item:=OLD;gone:=true;ELSE item:=NEW;gone:=NEW.deleted_at IS NOT NULL;END IF;
 clock:=to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
 IF item.type NOT IN('income','expense') THEN
  UPDATE project_notifications SET deleted=true,version=version+1,updated_at=clock,balance_pending=false WHERE id='entry:'||item.id AND NOT deleted;
  RETURN NULL;
 END IF;
 IF gone THEN
  UPDATE project_notifications SET deleted=true,version=version+1,updated_at=clock,balance_pending=false WHERE id='entry:'||item.id AND NOT deleted;
 ELSE
  INSERT INTO project_notifications(id,entry_id,type,amount,date,description,party,version,deleted,updated_at,balance_after,balance_pending) VALUES('entry:'||item.id,item.id,item.type,item.amount,item.date,item.description,item.party,1,false,clock,NULL,true)
  ON CONFLICT(id) DO UPDATE SET type=EXCLUDED.type,amount=EXCLUDED.amount,date=EXCLUDED.date,description=EXCLUDED.description,party=EXCLUDED.party,version=project_notifications.version+1,deleted=false,updated_at=EXCLUDED.updated_at,balance_after=NULL,balance_pending=true;
 END IF;
 RETURN NULL;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION bunyan.cash_notification() RETURNS trigger LANGUAGE plpgsql SET search_path=bunyan,pg_catalog AS $$
DECLARE balance bigint;gone boolean;clock text;
BEGIN
 IF current_setting('bunyan.importing',true)='yes' THEN RETURN NULL;END IF;
 -- Serializes concurrent threshold calculations after the ledger revision lock.
 PERFORM 1 FROM ledger_state WHERE id=1 FOR UPDATE;
 SELECT COALESCE(sum(CASE WHEN type IN('income','opening') THEN amount WHEN type='expense' AND method NOT IN('مدفوع سابقًا قبل الرصيد الافتتاحي','مدفوع خارج رصيد المشروع') THEN -amount ELSE 0 END),0) INTO balance FROM entries WHERE deleted_at IS NULL;
 -- Capture only changed rows marked by this transaction; historical rows stay unknown.
 UPDATE project_notifications SET balance_after=balance,balance_pending=false WHERE balance_pending AND NOT deleted AND type IN('income','expense');
 gone:=balance>=500000;clock:=to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
 INSERT INTO project_notifications(id,entry_id,type,amount,date,description,party,version,deleted,updated_at) VALUES('cash-low',NULL,'low_balance',balance,'','','',1,gone,clock)
 ON CONFLICT(id) DO UPDATE SET amount=EXCLUDED.amount,deleted=EXCLUDED.deleted,version=CASE WHEN project_notifications.deleted<>EXCLUDED.deleted THEN project_notifications.version+1 ELSE project_notifications.version END,updated_at=CASE WHEN project_notifications.deleted<>EXCLUDED.deleted THEN EXCLUDED.updated_at ELSE project_notifications.updated_at END;
 RETURN NULL;
END $$;
