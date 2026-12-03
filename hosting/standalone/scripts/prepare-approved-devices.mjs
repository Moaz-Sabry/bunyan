import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {neon} from '@neondatabase/serverless';

// Cleanup and migration bookkeeping share the approved-manager continuity guard.
// No database credentials, device tokens or account records are logged.
if(process.env.VERCEL==='1'&&process.env.VERCEL_ENV==='production'){
 if(!process.env.DATABASE_URL)throw Error('Approved-device preparation requires the configured production database.');
 const sql=neon(process.env.DATABASE_URL),name='0012_require_approved_devices.sql',migration=await readFile(new URL('../postgres-migrations/'+name,import.meta.url),'utf8');
 const checksum=createHash('sha256').update(migration).digest('hex');
 const checksumGuard=`DO $$ BEGIN IF EXISTS (SELECT 1 FROM bunyan._migrations WHERE name='0012_require_approved_devices.sql' AND checksum<>'${checksum}') THEN RAISE EXCEPTION 'The applied approved-device-only migration differs from the reviewed source.'; END IF; END $$`;
 const approvedAdminGuard=`DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM bunyan.project_sessions s JOIN bunyan.account_devices d ON d.id=s.device_id AND d.user_id='project-admin' AND d.approval_status='approved' WHERE s.role='admin_user' AND s.user_id IS NULL AND s.device_required=true AND s.device_id IS NOT NULL AND s.expires > (extract(epoch FROM clock_timestamp())*1000)::bigint) THEN RAISE EXCEPTION 'Open Bunyan on your current administrator device before enabling approved-device-only access.'; END IF; END $$`;
 const statements=migration.split('--> statement-breakpoint').map(value=>value.trim()).filter(Boolean);
 await sql.transaction([sql`SELECT pg_advisory_xact_lock(hashtext('bunyan-approved-devices-migration'))`,sql.query(checksumGuard),sql.query(approvedAdminGuard),...statements.map(statement=>sql.query(statement)),sql`INSERT INTO bunyan._migrations(name,checksum) VALUES(${name},${checksum}) ON CONFLICT(name) DO NOTHING`]);
 console.log('Approved-device-only access prepared; approved administrator continuity guard passed.');
}else{
 console.log('Approved-device-only production preparation skipped outside a production build.');
}
