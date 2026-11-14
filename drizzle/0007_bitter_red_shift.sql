CREATE TABLE `contractor_agreements` (
	`id` text PRIMARY KEY NOT NULL,
	`party` text NOT NULL,
	`work_item` text NOT NULL,
	`kind` text NOT NULL,
	`agreed` integer NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `entry_comments` (
	`id` text PRIMARY KEY NOT NULL,
	`entry_id` text NOT NULL,
	`body` text NOT NULL,
	`author_role` text NOT NULL,
	`author_name` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`entry_id`) REFERENCES `entries`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `work_budgets` (
	`work_item` text PRIMARY KEY NOT NULL,
	`labor` integer NOT NULL,
	`materials` integer NOT NULL,
	`version` integer DEFAULT 0 NOT NULL,
	`updated_at` text NOT NULL,
	`updated_by` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `entries` ADD `agreement_id` text REFERENCES contractor_agreements(id);
--> statement-breakpoint
CREATE INDEX entry_comments_entry_time ON entry_comments(entry_id,created_at);
--> statement-breakpoint
CREATE INDEX entries_agreement ON entries(agreement_id);
--> statement-breakpoint
CREATE TRIGGER entries_agreement_insert_guard BEFORE INSERT ON entries WHEN NEW.agreement_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM contractor_agreements a WHERE a.id=NEW.agreement_id AND NEW.type IN ('expense','due') AND a.party=NEW.party AND NEW.category=a.work_item||' — '||a.kind) BEGIN SELECT RAISE(ABORT,'Invalid contractor agreement'); END;
--> statement-breakpoint
CREATE TRIGGER entries_agreement_update_guard BEFORE UPDATE ON entries WHEN NEW.agreement_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM contractor_agreements a WHERE a.id=NEW.agreement_id AND NEW.type IN ('expense','due') AND a.party=NEW.party AND NEW.category=a.work_item||' — '||a.kind) BEGIN SELECT RAISE(ABORT,'Invalid contractor agreement'); END;
--> statement-breakpoint
CREATE TRIGGER agreement_link_audit AFTER UPDATE OF agreement_id ON entries WHEN NEW.agreement_id IS NOT OLD.agreement_id BEGIN
 INSERT INTO audit_events(id,entry_id,action,occurred_at,actor_name,reason,before_json,after_json) VALUES(lower(hex(randomblob(16))),NEW.id,'agreement_link',NEW.updated_at,NEW.updated_by,NEW.change_reason,json_object('agreementId',OLD.agreement_id),json_object('agreementId',NEW.agreement_id));
END;
--> statement-breakpoint
CREATE TRIGGER budget_audit_create AFTER INSERT ON work_budgets BEGIN
 INSERT INTO audit_events(id,entry_id,action,occurred_at,actor_name,reason,after_json) VALUES(lower(hex(randomblob(16))),'budget:'||NEW.work_item,'budget_create',NEW.updated_at,NEW.updated_by,'تحديد ميزانية بند',json_object('name',NEW.work_item,'amount',NEW.labor+NEW.materials,'labor',NEW.labor,'materials',NEW.materials));
END;
--> statement-breakpoint
CREATE TRIGGER budget_audit_update AFTER UPDATE ON work_budgets BEGIN
 INSERT INTO audit_events(id,entry_id,action,occurred_at,actor_name,reason,before_json,after_json) VALUES(lower(hex(randomblob(16))),'budget:'||NEW.work_item,'budget_update',NEW.updated_at,NEW.updated_by,'تعديل ميزانية بند',json_object('name',OLD.work_item,'amount',OLD.labor+OLD.materials,'labor',OLD.labor,'materials',OLD.materials),json_object('name',NEW.work_item,'amount',NEW.labor+NEW.materials,'labor',NEW.labor,'materials',NEW.materials));
END;
--> statement-breakpoint
CREATE TRIGGER agreement_audit_create AFTER INSERT ON contractor_agreements BEGIN
 INSERT INTO audit_events(id,entry_id,action,occurred_at,actor_name,reason,after_json) VALUES(lower(hex(randomblob(16))),NEW.id,'agreement_create',NEW.updated_at,'إدارة المشروع','تسجيل اتفاق مقاول',json_object('party',NEW.party,'name',NEW.work_item||' — '||NEW.kind,'amount',NEW.agreed,'description',NEW.notes));
END;
--> statement-breakpoint
CREATE TRIGGER agreement_audit_update AFTER UPDATE ON contractor_agreements BEGIN
 INSERT INTO audit_events(id,entry_id,action,occurred_at,actor_name,reason,before_json,after_json) VALUES(lower(hex(randomblob(16))),NEW.id,'agreement_update',NEW.updated_at,'إدارة المشروع','تعديل قيمة اتفاق أو ملاحظاته',json_object('party',OLD.party,'name',OLD.work_item||' — '||OLD.kind,'amount',OLD.agreed,'description',OLD.notes),json_object('party',NEW.party,'name',NEW.work_item||' — '||NEW.kind,'amount',NEW.agreed,'description',NEW.notes));
END;
