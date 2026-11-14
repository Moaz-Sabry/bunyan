SET LOCAL search_path TO bunyan, public;
--> statement-breakpoint
-- Atomic ledger guards on PostgreSQL. All ledger writers take the same transaction lock.
CREATE OR REPLACE FUNCTION bunyan_allocations(e entries) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
 SELECT CASE WHEN jsonb_array_length(e.payment_allocations)>0 THEN e.payment_allocations WHEN e.payment_id IS NOT NULL THEN jsonb_build_array(jsonb_build_object('paymentId',e.payment_id,'amount',e.amount)) ELSE '[]'::jsonb END
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION bunyan_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=bunyan,pg_catalog AS $$
DECLARE allocation jsonb; receipt entries; used bigint;
BEGIN
 IF current_setting('bunyan.importing',true)='yes' THEN IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF; END IF;
 PERFORM pg_advisory_xact_lock(84210937);
 IF TG_OP='DELETE' THEN
  IF EXISTS(SELECT 1 FROM entries e, jsonb_array_elements(bunyan_allocations(e)) a WHERE e.id<>OLD.id AND e.deleted_at IS NULL AND a->>'paymentId'=OLD.id) THEN RAISE EXCEPTION 'PAYMENT_HAS_LINKED_EXPENSES'; END IF;
  RETURN OLD;
 END IF;
 IF jsonb_typeof(NEW.payment_allocations)<>'array' THEN RAISE EXCEPTION 'INVALID_PAYMENT_ALLOCATIONS'; END IF;
 IF jsonb_array_length(NEW.payment_allocations)>0 AND (NEW.type<>'expense' OR (SELECT sum((a->>'amount')::bigint) FROM jsonb_array_elements(NEW.payment_allocations) a)<>NEW.amount OR (SELECT count(*) FROM jsonb_array_elements(NEW.payment_allocations))<>(SELECT count(DISTINCT a->>'paymentId') FROM jsonb_array_elements(NEW.payment_allocations) a) OR EXISTS(SELECT 1 FROM jsonb_array_elements(NEW.payment_allocations) a WHERE jsonb_typeof(a->'amount')<>'number' OR (a->>'amount') !~ '^[1-9][0-9]*$')) THEN RAISE EXCEPTION 'INVALID_PAYMENT_ALLOCATIONS'; END IF;
 IF NEW.deleted_at IS NOT NULL THEN
  IF TG_OP='UPDATE' AND EXISTS(SELECT 1 FROM entries e,jsonb_array_elements(bunyan_allocations(e)) a WHERE e.id<>NEW.id AND e.deleted_at IS NULL AND a->>'paymentId'=OLD.id) THEN RAISE EXCEPTION 'PAYMENT_HAS_LINKED_EXPENSES'; END IF;
  RETURN NEW;
 END IF;
 IF NEW.type='expense' AND NEW.duplicate_override=0 AND NEW.duplicate_key<>'' AND EXISTS(SELECT 1 FROM entries e WHERE e.id<>NEW.id AND e.deleted_at IS NULL AND e.type='expense' AND (e.duplicate_key=NEW.duplicate_key OR(e.amount=NEW.amount AND e.date=NEW.date AND e.category=NEW.category AND lower(trim(e.party))=lower(trim(NEW.party))))) THEN RAISE EXCEPTION 'DUPLICATE_EXPENSE'; END IF;
 FOR allocation IN SELECT value FROM jsonb_array_elements(bunyan_allocations(NEW)) LOOP
  SELECT * INTO receipt FROM entries WHERE id=allocation->>'paymentId' AND deleted_at IS NULL AND type IN('income','opening');
  IF NOT FOUND OR receipt.id=NEW.id THEN RAISE EXCEPTION 'INVALID_PAYMENT'; END IF;
  SELECT COALESCE(sum((a->>'amount')::bigint),0) INTO used FROM entries e,jsonb_array_elements(bunyan_allocations(e)) a WHERE e.id<>NEW.id AND e.type='expense' AND e.deleted_at IS NULL AND a->>'paymentId'=receipt.id;
  IF used+(allocation->>'amount')::bigint>receipt.amount THEN RAISE EXCEPTION 'PAYMENT_BALANCE_EXCEEDED'; END IF;
 END LOOP;
 IF TG_OP='UPDATE' THEN
  SELECT COALESCE(sum((a->>'amount')::bigint),0) INTO used FROM entries e,jsonb_array_elements(bunyan_allocations(e)) a WHERE e.id<>NEW.id AND e.type='expense' AND e.deleted_at IS NULL AND a->>'paymentId'=OLD.id;
  IF used>0 AND (NEW.type NOT IN('income','opening') OR NEW.amount<used OR NEW.deleted_at IS NOT NULL) THEN RAISE EXCEPTION 'PAYMENT_BALANCE_EXCEEDED'; END IF;
 END IF;
 RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER bunyan_ledger_guard BEFORE INSERT OR UPDATE OR DELETE ON entries FOR EACH ROW EXECUTE FUNCTION bunyan_guard();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION bunyan_entry_activity() RETURNS trigger LANGUAGE plpgsql SET search_path=bunyan,pg_catalog AS $$
DECLARE rowdata entries; event text; beforedata text; afterdata text;
BEGIN
 IF current_setting('bunyan.importing',true)='yes' THEN IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF; END IF;
 IF TG_OP='DELETE' THEN rowdata=OLD;event='delete';beforedata=to_jsonb(OLD)::text;
 ELSIF TG_OP='INSERT' THEN rowdata=NEW;event='create';afterdata=to_jsonb(NEW)::text;
 ELSE
  IF NEW.version=OLD.version THEN RETURN NEW; END IF;
  rowdata=NEW;beforedata=to_jsonb(OLD)::text;afterdata=to_jsonb(NEW)::text;
  event=CASE WHEN NEW.review_status='reviewed' AND OLD.review_status<>'reviewed' THEN 'review' WHEN NEW.review_status='pending' AND OLD.review_status='reviewed' THEN 'review_reset' ELSE 'update' END;
 END IF;
 INSERT INTO audit_events(id,entry_id,action,occurred_at,actor_name,actor_id,reason,before_json,after_json) VALUES(gen_random_uuid()::text,rowdata.id,event,COALESCE(rowdata.updated_at,now()::text),COALESCE(rowdata.updated_by,'إدارة المشروع'),rowdata.created_by_id,COALESCE(rowdata.change_reason,''),beforedata,afterdata);
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
--> statement-breakpoint
CREATE TRIGGER bunyan_entry_audit AFTER INSERT OR UPDATE OR DELETE ON entries FOR EACH ROW EXECUTE FUNCTION bunyan_entry_activity();
--> statement-breakpoint
CREATE INDEX audit_events_entry_time ON audit_events(entry_id,occurred_at);
--> statement-breakpoint
CREATE INDEX entries_payment_id_idx ON entries(payment_id);
--> statement-breakpoint
CREATE INDEX entries_payment_allocations_idx ON entries USING gin(payment_allocations);
