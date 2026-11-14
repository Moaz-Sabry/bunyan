ALTER TABLE `entries` ADD `time` text;
--> statement-breakpoint
CREATE TRIGGER entries_time_audit AFTER UPDATE OF time ON entries WHEN NEW.time IS NOT OLD.time BEGIN
 INSERT INTO audit_events(id,entry_id,action,occurred_at,actor_name,reason,before_json,after_json) VALUES(lower(hex(randomblob(16))),NEW.id,'time_update',COALESCE(NEW.updated_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')),COALESCE(NEW.updated_by,'إدارة المشروع'),'تعديل وقت العملية',json_object('date',OLD.date,'time',OLD.time),json_object('date',NEW.date,'time',NEW.time));
END;
--> statement-breakpoint
CREATE TRIGGER entries_time_delete_audit BEFORE DELETE ON entries WHEN OLD.time IS NOT NULL BEGIN
 INSERT INTO audit_events(id,entry_id,action,occurred_at,actor_name,reason,before_json,after_json) VALUES(lower(hex(randomblob(16))),OLD.id,'time_delete',COALESCE(OLD.updated_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')),COALESCE(OLD.updated_by,'إدارة المشروع'),'وقت العملية المحذوفة',json_object('date',OLD.date,'time',OLD.time),NULL);
END;
