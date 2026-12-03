import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {neon} from '@neondatabase/serverless';

// Additive schema preparation runs inside Vercel's existing secret environment.
// No database credentials or account records are written to output or source.
if(process.env.VERCEL==='1'&&process.env.VERCEL_ENV==='production'){
 if(!process.env.DATABASE_URL)throw Error('Device approval preparation requires the configured production database.');
 const sql=neon(process.env.DATABASE_URL),name='0011_device_approval.sql',migration=await readFile(new URL('../postgres-migrations/'+name,import.meta.url),'utf8');
 const checksum=createHash('sha256').update(migration).digest('hex');
 // This checksum is generated from the reviewed file, never supplied by a request.
 const checksumGuard=`DO $$ BEGIN IF EXISTS (SELECT 1 FROM bunyan._migrations WHERE name='0011_device_approval.sql' AND checksum<>'${checksum}') THEN RAISE EXCEPTION 'The applied device approval migration differs from the reviewed source.'; END IF; END $$`;
 const activeAdminGuard=`DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM bunyan.project_sessions WHERE role='admin_user' AND expires > (extract(epoch FROM clock_timestamp())*1000)::bigint) THEN RAISE EXCEPTION 'Sign in to the current administrator account before enabling device approval.'; END IF; END $$`;
 const approvedAdminGuard=`DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM bunyan.project_sessions s LEFT JOIN bunyan.account_devices d ON d.id=s.device_id AND d.user_id='project-admin' WHERE s.role='admin_user' AND s.expires > (extract(epoch FROM clock_timestamp())*1000)::bigint AND ((s.device_required=false AND s.device_id IS NULL) OR (d.approval_status='approved' AND s.device_id IS NOT NULL))) THEN RAISE EXCEPTION 'An active approved or legacy administrator session is required for device approval rollout.'; END IF; END $$`;
 const statements=migration.split('--> statement-breakpoint').map(value=>value.trim()).filter(Boolean);
 await sql.transaction([sql`SELECT pg_advisory_xact_lock(hashtext('bunyan-device-approval-migration'))`,sql.query(checksumGuard),sql.query(activeAdminGuard),...statements.map(statement=>sql.query(statement)),sql.query(approvedAdminGuard),sql`INSERT INTO bunyan._migrations(name,checksum) VALUES(${name},${checksum}) ON CONFLICT(name) DO NOTHING`]);
 console.log('Device approval schema prepared; administrator continuity guard passed.');
}else{
 console.log('Device approval production schema preparation skipped outside a production build.');
}
