CREATE TRIGGER payment_balance_insert BEFORE INSERT ON entries WHEN NEW.type='expense' AND NEW.deleted_at IS NULL AND EXISTS(
 SELECT 1 FROM json_each(CASE WHEN json_array_length(NEW.payment_allocations)>0 THEN NEW.payment_allocations WHEN NEW.payment_id IS NOT NULL THEN json_array(json_object('paymentId',NEW.payment_id,'amount',NEW.amount)) ELSE '[]' END) a
 JOIN entries p ON p.id=json_extract(a.value,'$.paymentId')
 WHERE json_extract(a.value,'$.amount')+COALESCE((
 SELECT SUM(json_extract(b.value,'$.amount')) FROM entries e,
 json_each(CASE WHEN json_array_length(e.payment_allocations)>0 THEN e.payment_allocations WHEN e.payment_id IS NOT NULL THEN json_array(json_object('paymentId',e.payment_id,'amount',e.amount)) ELSE '[]' END) b
 WHERE e.id!=NEW.id AND e.deleted_at IS NULL AND e.type='expense' AND json_extract(b.value,'$.paymentId')=p.id
 ),0)>p.amount
) BEGIN SELECT RAISE(ABORT,'PAYMENT_BALANCE_EXCEEDED'); END;
--> statement-breakpoint
CREATE TRIGGER payment_balance_update BEFORE UPDATE ON entries WHEN NEW.type='expense' AND NEW.deleted_at IS NULL AND EXISTS(
 SELECT 1 FROM json_each(CASE WHEN json_array_length(NEW.payment_allocations)>0 THEN NEW.payment_allocations WHEN NEW.payment_id IS NOT NULL THEN json_array(json_object('paymentId',NEW.payment_id,'amount',NEW.amount)) ELSE '[]' END) a
 JOIN entries p ON p.id=json_extract(a.value,'$.paymentId')
 WHERE json_extract(a.value,'$.amount')+COALESCE((
 SELECT SUM(json_extract(b.value,'$.amount')) FROM entries e,
 json_each(CASE WHEN json_array_length(e.payment_allocations)>0 THEN e.payment_allocations WHEN e.payment_id IS NOT NULL THEN json_array(json_object('paymentId',e.payment_id,'amount',e.amount)) ELSE '[]' END) b
 WHERE e.id!=NEW.id AND e.deleted_at IS NULL AND e.type='expense' AND json_extract(b.value,'$.paymentId')=p.id
 ),0)>p.amount
) BEGIN SELECT RAISE(ABORT,'PAYMENT_BALANCE_EXCEEDED'); END;