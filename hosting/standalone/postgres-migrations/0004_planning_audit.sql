CREATE FUNCTION bunyan.planning_activity() RETURNS trigger LANGUAGE plpgsql SET search_path=bunyan,pg_catalog AS $$
DECLARE kind text; recordid text; actor text;
BEGIN
 IF current_setting('bunyan.importing',true)='yes' THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='work_budgets' THEN kind='budget';recordid='budget:'||NEW.work_item;actor=NEW.updated_by;ELSE kind='agreement';recordid=NEW.id;actor='إدارة المشروع';END IF;
 INSERT INTO audit_events(id,entry_id,action,occurred_at,actor_name,reason,before_json,after_json) VALUES(gen_random_uuid()::text,recordid,kind||CASE WHEN TG_OP='INSERT' THEN '_create' ELSE '_update' END,NEW.updated_at,actor,'',CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD)::text ELSE NULL END,to_jsonb(NEW)::text);
 RETURN NEW;
END $$;
CREATE TRIGGER budget_activity AFTER INSERT OR UPDATE ON bunyan.work_budgets FOR EACH ROW EXECUTE FUNCTION bunyan.planning_activity();
CREATE TRIGGER agreement_activity AFTER INSERT OR UPDATE ON bunyan.contractor_agreements FOR EACH ROW EXECUTE FUNCTION bunyan.planning_activity();
