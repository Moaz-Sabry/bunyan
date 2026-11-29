ALTER TABLE project_notifications ADD COLUMN balance_after integer;
--> statement-breakpoint
ALTER TABLE project_notifications ADD COLUMN balance_pending integer NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TRIGGER notification_balance_insert AFTER INSERT ON project_notifications WHEN NEW.type IN('income','expense') AND NOT NEW.deleted BEGIN
 UPDATE project_notifications SET balance_after=(SELECT COALESCE(sum(CASE WHEN type IN('income','opening') THEN amount WHEN type='expense' AND method NOT IN('مدفوع سابقًا قبل الرصيد الافتتاحي','مدفوع خارج رصيد المشروع') THEN -amount ELSE 0 END),0) FROM entries WHERE deleted_at IS NULL),balance_pending=0 WHERE id=NEW.id;
END;
--> statement-breakpoint
CREATE TRIGGER notification_balance_update AFTER UPDATE ON project_notifications WHEN NEW.type IN('income','expense') AND NOT NEW.deleted AND NEW.version<>OLD.version BEGIN
 UPDATE project_notifications SET balance_after=(SELECT COALESCE(sum(CASE WHEN type IN('income','opening') THEN amount WHEN type='expense' AND method NOT IN('مدفوع سابقًا قبل الرصيد الافتتاحي','مدفوع خارج رصيد المشروع') THEN -amount ELSE 0 END),0) FROM entries WHERE deleted_at IS NULL),balance_pending=0 WHERE id=NEW.id;
END;
