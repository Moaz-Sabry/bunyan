CREATE TABLE project_notifications(id text PRIMARY KEY,entry_id text,type text NOT NULL,amount integer NOT NULL,date text NOT NULL,description text NOT NULL,party text NOT NULL,version integer NOT NULL,deleted integer NOT NULL DEFAULT 0,updated_at text NOT NULL);
--> statement-breakpoint
CREATE INDEX project_notifications_updated ON project_notifications(updated_at);
--> statement-breakpoint
CREATE TABLE push_subscriptions(id text PRIMARY KEY,user_id text NOT NULL,session_hash text NOT NULL,endpoint text NOT NULL,p256dh text NOT NULL,auth text NOT NULL,created_at text NOT NULL);
--> statement-breakpoint
CREATE INDEX push_subscriptions_user ON push_subscriptions(user_id);
--> statement-breakpoint
CREATE TABLE push_deliveries(id text PRIMARY KEY,notification_id text NOT NULL,subscription_id text NOT NULL,version integer NOT NULL,delivered_version integer NOT NULL DEFAULT 0,claimed_until integer NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE INDEX push_deliveries_subscription ON push_deliveries(subscription_id);

--> statement-breakpoint
CREATE TRIGGER notification_entry_insert AFTER INSERT ON entries WHEN 1 BEGIN
UPDATE project_notifications SET deleted=1,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id='entry:'||NEW.id AND NOT deleted AND ((NEW.deleted_at IS NOT NULL OR NEW.type NOT IN('income','expense')));
INSERT INTO project_notifications(id,entry_id,type,amount,date,description,party,version,deleted,updated_at) SELECT 'entry:'||NEW.id,NEW.id,NEW.type,NEW.amount,NEW.date,NEW.description,NEW.party,1,0,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE NEW.type IN('income','expense') AND NEW.deleted_at IS NULL ON CONFLICT(id) DO UPDATE SET type=excluded.type,amount=excluded.amount,date=excluded.date,description=excluded.description,party=excluded.party,version=project_notifications.version+1,deleted=0,updated_at=excluded.updated_at;
INSERT INTO project_notifications(id,entry_id,type,amount,date,description,party,version,deleted,updated_at) SELECT 'cash-low',NULL,'low_balance',balance,'','','',1,balance>=500000,strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM (SELECT COALESCE(sum(CASE WHEN type IN('income','opening') THEN amount WHEN type='expense' AND method NOT IN('مدفوع سابقًا قبل الرصيد الافتتاحي','مدفوع خارج رصيد المشروع') THEN -amount ELSE 0 END),0) balance FROM entries WHERE deleted_at IS NULL) cash WHERE 1 ON CONFLICT(id) DO UPDATE SET amount=excluded.amount,deleted=excluded.deleted,version=CASE WHEN project_notifications.deleted<>excluded.deleted THEN project_notifications.version+1 ELSE project_notifications.version END,updated_at=CASE WHEN project_notifications.deleted<>excluded.deleted THEN excluded.updated_at ELSE project_notifications.updated_at END;
END;

--> statement-breakpoint
CREATE TRIGGER notification_entry_update AFTER UPDATE ON entries WHEN 1 AND (NEW.type IS NOT OLD.type OR NEW.date IS NOT OLD.date OR NEW.amount IS NOT OLD.amount OR NEW.category IS NOT OLD.category OR NEW.party IS NOT OLD.party OR NEW.description IS NOT OLD.description OR NEW.method IS NOT OLD.method OR NEW.ref IS NOT OLD.ref OR NEW.deleted_at IS NOT OLD.deleted_at) BEGIN
UPDATE project_notifications SET deleted=1,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id='entry:'||NEW.id AND NOT deleted AND ((NEW.deleted_at IS NOT NULL OR NEW.type NOT IN('income','expense')));
INSERT INTO project_notifications(id,entry_id,type,amount,date,description,party,version,deleted,updated_at) SELECT 'entry:'||NEW.id,NEW.id,NEW.type,NEW.amount,NEW.date,NEW.description,NEW.party,1,0,strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE NEW.type IN('income','expense') AND NEW.deleted_at IS NULL ON CONFLICT(id) DO UPDATE SET type=excluded.type,amount=excluded.amount,date=excluded.date,description=excluded.description,party=excluded.party,version=project_notifications.version+1,deleted=0,updated_at=excluded.updated_at;
INSERT INTO project_notifications(id,entry_id,type,amount,date,description,party,version,deleted,updated_at) SELECT 'cash-low',NULL,'low_balance',balance,'','','',1,balance>=500000,strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM (SELECT COALESCE(sum(CASE WHEN type IN('income','opening') THEN amount WHEN type='expense' AND method NOT IN('مدفوع سابقًا قبل الرصيد الافتتاحي','مدفوع خارج رصيد المشروع') THEN -amount ELSE 0 END),0) balance FROM entries WHERE deleted_at IS NULL) cash WHERE 1 ON CONFLICT(id) DO UPDATE SET amount=excluded.amount,deleted=excluded.deleted,version=CASE WHEN project_notifications.deleted<>excluded.deleted THEN project_notifications.version+1 ELSE project_notifications.version END,updated_at=CASE WHEN project_notifications.deleted<>excluded.deleted THEN excluded.updated_at ELSE project_notifications.updated_at END;
END;

--> statement-breakpoint
CREATE TRIGGER notification_entry_delete AFTER DELETE ON entries WHEN 1 BEGIN
UPDATE project_notifications SET deleted=1,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id='entry:'||OLD.id AND NOT deleted AND (1);
INSERT INTO project_notifications(id,entry_id,type,amount,date,description,party,version,deleted,updated_at) SELECT 'cash-low',NULL,'low_balance',balance,'','','',1,balance>=500000,strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM (SELECT COALESCE(sum(CASE WHEN type IN('income','opening') THEN amount WHEN type='expense' AND method NOT IN('مدفوع سابقًا قبل الرصيد الافتتاحي','مدفوع خارج رصيد المشروع') THEN -amount ELSE 0 END),0) balance FROM entries WHERE deleted_at IS NULL) cash WHERE 1 ON CONFLICT(id) DO UPDATE SET amount=excluded.amount,deleted=excluded.deleted,version=CASE WHEN project_notifications.deleted<>excluded.deleted THEN project_notifications.version+1 ELSE project_notifications.version END,updated_at=CASE WHEN project_notifications.deleted<>excluded.deleted THEN excluded.updated_at ELSE project_notifications.updated_at END;
END;
