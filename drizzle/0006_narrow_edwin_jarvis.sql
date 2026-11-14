CREATE TABLE `audit_events` (
	`id` text PRIMARY KEY NOT NULL,
	`entry_id` text NOT NULL,
	`action` text NOT NULL,
	`occurred_at` text NOT NULL,
	`actor_name` text NOT NULL,
	`reason` text DEFAULT '' NOT NULL,
	`before_json` text,
	`after_json` text
);
--> statement-breakpoint
CREATE TABLE `entry_references` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`entry_id` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `entry_references_entry_id_unique` ON `entry_references` (`entry_id`);--> statement-breakpoint
ALTER TABLE `entries` ADD `reference` text;--> statement-breakpoint
ALTER TABLE `entries` ADD `review_status` text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE `entries` ADD `reviewed_at` text;--> statement-breakpoint
ALTER TABLE `entries` ADD `reviewed_by` text;--> statement-breakpoint
ALTER TABLE `entries` ADD `created_at` text;--> statement-breakpoint
ALTER TABLE `entries` ADD `updated_at` text;--> statement-breakpoint
ALTER TABLE `entries` ADD `updated_by` text;--> statement-breakpoint
ALTER TABLE `entries` ADD `change_reason` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `entries` ADD `version` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `entries` ADD `deleted_at` text;--> statement-breakpoint
CREATE UNIQUE INDEX `entries_reference_unique` ON `entries` (`reference`);
--> statement-breakpoint
CREATE INDEX audit_events_entry_time ON audit_events(entry_id,occurred_at);
--> statement-breakpoint
CREATE TRIGGER entries_audit_create AFTER INSERT ON entries BEGIN
 INSERT INTO audit_events(id,entry_id,action,occurred_at,actor_name,reason,before_json,after_json) VALUES(lower(hex(randomblob(16))),NEW.id,'create',COALESCE(NEW.updated_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')),COALESCE(NEW.updated_by,'إدارة المشروع'),NEW.change_reason,NULL,json_object('id',NEW.id,'reference',NEW.reference,'type',NEW.type,'date',NEW.date,'amount',NEW.amount,'category',NEW.category,'party',NEW.party,'description',NEW.description,'method',NEW.method,'ref',NEW.ref,'paymentId',NEW.payment_id,'reviewStatus',NEW.review_status,'reviewedAt',NEW.reviewed_at,'reviewedBy',NEW.reviewed_by,'createdAt',NEW.created_at,'updatedAt',NEW.updated_at,'version',NEW.version,'deletedAt',NEW.deleted_at));
END;
--> statement-breakpoint
CREATE TRIGGER entries_audit_update AFTER UPDATE ON entries WHEN NEW.version!=OLD.version BEGIN
 INSERT INTO audit_events(id,entry_id,action,occurred_at,actor_name,reason,before_json,after_json) VALUES(lower(hex(randomblob(16))),NEW.id,CASE WHEN NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL THEN 'cancel' WHEN NEW.deleted_at IS NULL AND OLD.deleted_at IS NOT NULL THEN 'restore' WHEN NEW.review_status='reviewed' AND OLD.review_status!='reviewed' THEN 'review' WHEN NEW.review_status='pending' AND OLD.review_status='reviewed' THEN 'review_reset' ELSE 'update' END,COALESCE(NEW.updated_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')),COALESCE(NEW.updated_by,'إدارة المشروع'),NEW.change_reason,json_object('id',OLD.id,'reference',OLD.reference,'type',OLD.type,'date',OLD.date,'amount',OLD.amount,'category',OLD.category,'party',OLD.party,'description',OLD.description,'method',OLD.method,'ref',OLD.ref,'paymentId',OLD.payment_id,'reviewStatus',OLD.review_status,'reviewedAt',OLD.reviewed_at,'reviewedBy',OLD.reviewed_by,'createdAt',OLD.created_at,'updatedAt',OLD.updated_at,'version',OLD.version,'deletedAt',OLD.deleted_at),json_object('id',NEW.id,'reference',NEW.reference,'type',NEW.type,'date',NEW.date,'amount',NEW.amount,'category',NEW.category,'party',NEW.party,'description',NEW.description,'method',NEW.method,'ref',NEW.ref,'paymentId',NEW.payment_id,'reviewStatus',NEW.review_status,'reviewedAt',NEW.reviewed_at,'reviewedBy',NEW.reviewed_by,'createdAt',NEW.created_at,'updatedAt',NEW.updated_at,'version',NEW.version,'deletedAt',NEW.deleted_at));
END;
--> statement-breakpoint
CREATE TRIGGER attachment_audit_add AFTER INSERT ON attachments BEGIN
 UPDATE entries SET review_status='pending',reviewed_at=NULL,reviewed_by=NULL,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_by='إدارة المشروع',change_reason='إرفاق مستند: '||NEW.name WHERE id=NEW.entry_id;
 INSERT INTO audit_events(id,entry_id,action,occurred_at,actor_name,reason,before_json,after_json) VALUES(lower(hex(randomblob(16))),NEW.entry_id,'attachment_add',strftime('%Y-%m-%dT%H:%M:%fZ','now'),'إدارة المشروع','إرفاق مستند',NULL,json_object('id',NEW.id,'entryId',NEW.entry_id,'name',NEW.name,'mime',NEW.mime,'size',NEW.size));
END;
--> statement-breakpoint
CREATE TRIGGER attachment_audit_remove AFTER DELETE ON attachments BEGIN
 UPDATE entries SET review_status='pending',reviewed_at=NULL,reviewed_by=NULL,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_by='إدارة المشروع',change_reason='حذف مستند: '||OLD.name WHERE id=OLD.entry_id;
 INSERT INTO audit_events(id,entry_id,action,occurred_at,actor_name,reason,before_json,after_json) VALUES(lower(hex(randomblob(16))),OLD.entry_id,'attachment_remove',strftime('%Y-%m-%dT%H:%M:%fZ','now'),'إدارة المشروع','حذف مستند',json_object('id',OLD.id,'entryId',OLD.entry_id,'name',OLD.name,'mime',OLD.mime,'size',OLD.size),NULL);
END;

--> statement-breakpoint
CREATE TRIGGER entries_payment_insert_guard BEFORE INSERT ON entries WHEN NEW.deleted_at IS NULL AND NEW.payment_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM entries p WHERE p.id=NEW.payment_id AND p.deleted_at IS NULL AND p.type IN ('income','opening')) BEGIN SELECT RAISE(ABORT,'Invalid active payment'); END;
--> statement-breakpoint
CREATE TRIGGER entries_payment_update_guard BEFORE UPDATE ON entries WHEN NEW.deleted_at IS NULL AND NEW.payment_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM entries p WHERE p.id=NEW.payment_id AND p.deleted_at IS NULL AND p.type IN ('income','opening')) BEGIN SELECT RAISE(ABORT,'Invalid active payment'); END;
--> statement-breakpoint
CREATE TRIGGER entries_parent_guard BEFORE UPDATE ON entries WHEN (NEW.deleted_at IS NOT NULL OR NEW.type NOT IN ('income','opening')) AND EXISTS(SELECT 1 FROM entries c WHERE c.payment_id=OLD.id AND c.deleted_at IS NULL) BEGIN SELECT RAISE(ABORT,'Payment has active expenses'); END;

--> statement-breakpoint
CREATE TRIGGER entries_audit_delete BEFORE DELETE ON entries BEGIN
 INSERT INTO audit_events(id,entry_id,action,occurred_at,actor_name,reason,before_json,after_json) VALUES(lower(hex(randomblob(16))),OLD.id,'delete',COALESCE(OLD.updated_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')),COALESCE(OLD.updated_by,'إدارة المشروع'),OLD.change_reason,json_object('id',OLD.id,'reference',OLD.reference,'type',OLD.type,'date',OLD.date,'amount',OLD.amount,'category',OLD.category,'party',OLD.party,'description',OLD.description,'method',OLD.method,'ref',OLD.ref,'paymentId',OLD.payment_id,'reviewStatus',OLD.review_status,'reviewedAt',OLD.reviewed_at,'reviewedBy',OLD.reviewed_by,'version',OLD.version),NULL);
END;
