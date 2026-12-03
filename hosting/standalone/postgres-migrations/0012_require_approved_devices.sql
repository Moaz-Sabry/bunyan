-- Retain sessions only when they are bound to a currently approved device for
-- the same authenticated account. No monitoring history grants authorization.
DELETE FROM bunyan.project_sessions s
WHERE s.device_id IS NULL OR NOT EXISTS(
 SELECT 1 FROM bunyan.account_devices d
 WHERE d.id=s.device_id AND d.approval_status='approved'
 AND d.user_id=CASE WHEN s.user_id IS NOT NULL THEN s.user_id WHEN s.role='admin_user' THEN 'project-admin' WHEN s.role='viewer' THEN 'legacy-owner' ELSE NULL END
);
--> statement-breakpoint
UPDATE bunyan.project_sessions SET device_required=true WHERE NOT device_required;
