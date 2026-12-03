DELETE FROM project_sessions
WHERE device_id IS NULL OR NOT EXISTS(
 SELECT 1 FROM account_devices d
 WHERE d.id=project_sessions.device_id AND d.approval_status='approved'
 AND d.user_id=CASE WHEN project_sessions.user_id IS NOT NULL THEN project_sessions.user_id WHEN project_sessions.role='admin_user' THEN 'project-admin' WHEN project_sessions.role='viewer' THEN 'legacy-owner' ELSE NULL END
);
--> statement-breakpoint
UPDATE project_sessions SET device_required=1 WHERE device_required<>1;
