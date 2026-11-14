ALTER TABLE `entries` ADD `payment_allocations` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
CREATE TRIGGER entries_allocation_insert_guard BEFORE INSERT ON entries WHEN
 json_valid(NEW.payment_allocations)=0 OR json_type(NEW.payment_allocations)!='array' OR
 (json_array_length(NEW.payment_allocations)>0 AND (
 NEW.type!='expense' OR
 (SELECT SUM(json_extract(value,'$.amount')) FROM json_each(NEW.payment_allocations))!=NEW.amount OR
 (SELECT COUNT(*) FROM json_each(NEW.payment_allocations))!=(SELECT COUNT(DISTINCT json_extract(value,'$.paymentId')) FROM json_each(NEW.payment_allocations)) OR
 EXISTS(SELECT 1 FROM json_each(NEW.payment_allocations) a WHERE json_type(a.value,'$.amount')!='integer' OR json_extract(a.value,'$.amount')<=0 OR NOT EXISTS(SELECT 1 FROM entries p WHERE p.id=json_extract(a.value,'$.paymentId') AND p.id!=NEW.id AND p.deleted_at IS NULL AND p.type IN ('income','opening')))
 )) BEGIN SELECT RAISE(ABORT,'Invalid payment allocations'); END;
--> statement-breakpoint
CREATE TRIGGER entries_allocation_update_guard BEFORE UPDATE ON entries WHEN
 json_valid(NEW.payment_allocations)=0 OR json_type(NEW.payment_allocations)!='array' OR
 (json_array_length(NEW.payment_allocations)>0 AND (
 NEW.type!='expense' OR
 (SELECT SUM(json_extract(value,'$.amount')) FROM json_each(NEW.payment_allocations))!=NEW.amount OR
 (SELECT COUNT(*) FROM json_each(NEW.payment_allocations))!=(SELECT COUNT(DISTINCT json_extract(value,'$.paymentId')) FROM json_each(NEW.payment_allocations)) OR
 EXISTS(SELECT 1 FROM json_each(NEW.payment_allocations) a WHERE json_type(a.value,'$.amount')!='integer' OR json_extract(a.value,'$.amount')<=0 OR NOT EXISTS(SELECT 1 FROM entries p WHERE p.id=json_extract(a.value,'$.paymentId') AND p.id!=NEW.id AND p.deleted_at IS NULL AND p.type IN ('income','opening')))
 )) BEGIN SELECT RAISE(ABORT,'Invalid payment allocations'); END;
--> statement-breakpoint
CREATE TRIGGER entries_allocation_parent_update_guard BEFORE UPDATE ON entries WHEN
 (NEW.deleted_at IS NOT NULL OR NEW.type NOT IN ('income','opening')) AND
 EXISTS(SELECT 1 FROM entries c,json_each(c.payment_allocations) a WHERE c.deleted_at IS NULL AND json_extract(a.value,'$.paymentId')=OLD.id)
 BEGIN SELECT RAISE(ABORT,'Payment has allocated expenses'); END;
--> statement-breakpoint
CREATE TRIGGER entries_allocation_parent_delete_guard BEFORE DELETE ON entries WHEN
 EXISTS(SELECT 1 FROM entries c,json_each(c.payment_allocations) a WHERE json_extract(a.value,'$.paymentId')=OLD.id)
 BEGIN SELECT RAISE(ABORT,'Payment has allocated expenses'); END;
