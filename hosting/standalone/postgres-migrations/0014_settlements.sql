-- Settlements are returned money, not expenses. Extend durable notifications and
-- cash-balance snapshots to understand the new ledger type.
CREATE OR REPLACE FUNCTION bunyan.entry_notification() RETURNS trigger LANGUAGE plpgsql SET search_path=bunyan,pg_catalog AS $$
DECLARE item entries; gone boolean; clock text;
BEGIN
 IF current_setting('bunyan.importing',true)='yes' THEN RETURN NULL; END IF;
 IF TG_OP='UPDATE' AND ROW(NEW.type,NEW.date,NEW.amount,NEW.category,NEW.party,NEW.description,NEW.method,NEW.ref,NEW.deleted_at) IS NOT DISTINCT FROM ROW(OLD.type,OLD.date,OLD.amount,OLD.category,OLD.party,OLD.description,OLD.method,OLD.ref,OLD.deleted_at) THEN RETURN NULL; END IF;
 IF TG_OP='DELETE' THEN item:=OLD;gone:=true;ELSE item:=NEW;gone:=NEW.deleted_at IS NOT NULL;END IF;
 clock:=to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
 IF item.type NOT IN('income','expense','settlement') THEN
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
 PERFORM 1 FROM ledger_state WHERE id=1 FOR UPDATE;
 SELECT COALESCE(sum(CASE WHEN type IN('income','opening') THEN amount WHEN type='expense' AND method NOT IN('مدفوع سابقًا قبل الرصيد الافتتاحي','مدفوع خارج رصيد المشروع') THEN -amount WHEN type='settlement' THEN -amount ELSE 0 END),0) INTO balance FROM entries WHERE deleted_at IS NULL;
 UPDATE project_notifications SET balance_after=balance,balance_pending=false WHERE balance_pending AND NOT deleted AND type IN('income','expense','settlement');
 gone:=balance>=500000;clock:=to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
 INSERT INTO project_notifications(id,entry_id,type,amount,date,description,party,version,deleted,updated_at) VALUES('cash-low',NULL,'low_balance',balance,'','','',1,gone,clock)
 ON CONFLICT(id) DO UPDATE SET amount=EXCLUDED.amount,deleted=EXCLUDED.deleted,version=CASE WHEN project_notifications.deleted<>EXCLUDED.deleted THEN project_notifications.version+1 ELSE project_notifications.version END,updated_at=CASE WHEN project_notifications.deleted<>EXCLUDED.deleted THEN EXCLUDED.updated_at ELSE project_notifications.updated_at END;
 RETURN NULL;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION bunyan_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=bunyan,pg_catalog AS $$
DECLARE allocation jsonb; receipt entries; used bigint; returned bigint;
BEGIN
 IF current_setting('bunyan.importing',true)='yes' THEN IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF; END IF;
 PERFORM pg_advisory_xact_lock(84210937);
 IF TG_OP='DELETE' THEN
  IF EXISTS(SELECT 1 FROM entries e, jsonb_array_elements(bunyan_allocations(e)) a WHERE e.id<>OLD.id AND e.deleted_at IS NULL AND a->>'paymentId'=OLD.id) THEN RAISE EXCEPTION 'PAYMENT_HAS_LINKED_EXPENSES'; END IF;
  RETURN OLD;
 END IF;
 IF jsonb_typeof(NEW.payment_allocations)<>'array' THEN RAISE EXCEPTION 'INVALID_PAYMENT_ALLOCATIONS'; END IF;
 IF jsonb_array_length(NEW.payment_allocations)>0 AND (NEW.type<>'expense' OR (SELECT sum((a->>'amount')::bigint) FROM jsonb_array_elements(NEW.payment_allocations) a)<>NEW.amount OR (SELECT count(*) FROM jsonb_array_elements(NEW.payment_allocations))<>(SELECT count(DISTINCT a->>'paymentId') FROM jsonb_array_elements(NEW.payment_allocations) a) OR EXISTS(SELECT 1 FROM jsonb_array_elements(NEW.payment_allocations) a WHERE jsonb_typeof(a->'amount')<>'number' OR (a->>'amount') !~ '^[1-9][0-9]*$')) THEN RAISE EXCEPTION 'INVALID_PAYMENT_ALLOCATIONS'; END IF;
 IF NEW.type='settlement' AND (jsonb_array_length(NEW.payment_allocations)>0 OR NEW.payment_id IS NULL OR NEW.amount<=0) THEN RAISE EXCEPTION 'INVALID_SETTLEMENT'; END IF;
 IF NEW.deleted_at IS NOT NULL THEN
  IF TG_OP='UPDATE' AND EXISTS(SELECT 1 FROM entries e,jsonb_array_elements(bunyan_allocations(e)) a WHERE e.id<>NEW.id AND e.deleted_at IS NULL AND a->>'paymentId'=OLD.id) THEN RAISE EXCEPTION 'PAYMENT_HAS_LINKED_EXPENSES'; END IF;
  RETURN NEW;
 END IF;
 IF NEW.type='expense' AND NEW.duplicate_override=0 AND NEW.duplicate_key<>'' AND EXISTS(SELECT 1 FROM entries e WHERE e.id<>NEW.id AND e.deleted_at IS NULL AND e.type='expense' AND (e.duplicate_key=NEW.duplicate_key OR(e.amount=NEW.amount AND e.date=NEW.date AND e.category=NEW.category AND lower(trim(e.party))=lower(trim(NEW.party))))) THEN RAISE EXCEPTION 'DUPLICATE_EXPENSE'; END IF;
 FOR allocation IN SELECT value FROM jsonb_array_elements(bunyan_allocations(NEW)) LOOP
  SELECT * INTO receipt FROM entries WHERE id=allocation->>'paymentId' AND deleted_at IS NULL AND type IN('income','opening');
  IF NOT FOUND OR receipt.id=NEW.id THEN RAISE EXCEPTION 'INVALID_PAYMENT'; END IF;
  SELECT COALESCE(sum((a->>'amount')::bigint),0) INTO used FROM entries e,jsonb_array_elements(bunyan_allocations(e)) a WHERE e.id<>NEW.id AND e.type='expense' AND e.deleted_at IS NULL AND a->>'paymentId'=receipt.id;
  SELECT COALESCE(sum(e.amount),0) INTO returned FROM entries e WHERE e.id<>NEW.id AND e.type='settlement' AND e.deleted_at IS NULL AND e.payment_id=receipt.id;
  IF used+returned+(allocation->>'amount')::bigint>receipt.amount THEN RAISE EXCEPTION 'PAYMENT_BALANCE_EXCEEDED'; END IF;
 END LOOP;
 IF TG_OP='UPDATE' THEN
  SELECT COALESCE(sum((a->>'amount')::bigint),0)+COALESCE((SELECT sum(e.amount) FROM entries e WHERE e.id<>NEW.id AND e.type='settlement' AND e.deleted_at IS NULL AND e.payment_id=OLD.id),0) INTO used FROM entries e,jsonb_array_elements(bunyan_allocations(e)) a WHERE e.id<>NEW.id AND e.type='expense' AND e.deleted_at IS NULL AND a->>'paymentId'=OLD.id;
  IF used>0 AND (NEW.type NOT IN('income','opening') OR NEW.amount<used OR NEW.deleted_at IS NOT NULL) THEN RAISE EXCEPTION 'PAYMENT_BALANCE_EXCEEDED'; END IF;
 END IF;
 RETURN NEW;
END $$;

