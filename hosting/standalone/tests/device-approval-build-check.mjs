import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {registerHooks} from 'node:module';
import {fileURLToPath} from 'node:url';
import {PGlite} from '@electric-sql/pglite';

const migrationName='0011_device_approval.sql',migrationUrl=new URL('../postgres-migrations/'+migrationName,import.meta.url);
const checksum=createHash('sha256').update(readFileSync(migrationUrl)).digest('hex');
const scriptUrl=new URL('../scripts/prepare-device-approval.mjs',import.meta.url);
const initializeUrl=new URL('../initialize.mjs',import.meta.url);
const environment=Object.fromEntries(['VERCEL','VERCEL_ENV','DATABASE_URL'].map(key=>[key,process.env[key]]));
const databases=[],executed=[];let currentDb,run=0,checks=0;
const check=(label,actual,expected)=>{assert.deepEqual(actual,expected,label);checks++;};
registerHooks({resolve(specifier,context,next){
 const parent=context.parentURL?.split('?')[0];
 if(specifier==='@neondatabase/serverless'&&(parent===scriptUrl.href||parent===initializeUrl.href))return {url:'data:text/javascript,export const neon=()=>globalThis.__deviceApprovalBuildNeon;',shortCircuit:true};
 return next(specifier,context);
}});
class Query{
 constructor(text,params=[]){Object.assign(this,{text,params});}
 then(resolve,reject){return currentDb.query(this.text,this.params).then(result=>resolve(result.rows),reject);}
}
const neon=(strings,...values)=>new Query(strings.reduce((text,part,index)=>text+(index?'$'+index:'')+part,''),values);
neon.query=(text,params=[])=>new Query(text,params);
neon.transaction=queries=>currentDb.transaction(async transaction=>{
 const results=[];
 for(const query of queries){
  executed.push(query.text);
  // PGlite does not need a server advisory lock. Keep its ordered transaction
  // position while exercising every migration/guard against real PostgreSQL.
  const result=await transaction.query(query.text.includes('pg_advisory_xact_lock')?'SELECT 1 AS locked':query.text,query.params);
  results.push(result.rows);
 }
 return results;
});
globalThis.__deviceApprovalBuildNeon=neon;
Object.assign(process.env,{VERCEL:'1',VERCEL_ENV:'production',DATABASE_URL:'postgres://isolated-build-check.invalid/bunyan'});
async function fresh(withMigrationRecords=false){
 currentDb=new PGlite();databases.push(currentDb);executed.length=0;
 const directory=new URL('../postgres-migrations/',import.meta.url),names=readdirSync(directory).filter(name=>name.endsWith('.sql')&&name<migrationName).sort(),ddl=names.map(name=>readFileSync(new URL(name,directory),'utf8').replaceAll('--> statement-breakpoint','')).join('\n');
 await currentDb.exec('BEGIN;'+ddl+'\nCREATE TABLE bunyan._migrations(name text PRIMARY KEY,checksum text NOT NULL);COMMIT;');
 if(withMigrationRecords)for(const name of names)await currentDb.query('INSERT INTO bunyan._migrations(name,checksum) VALUES($1,$2)',[name,createHash('sha256').update(readFileSync(new URL(name,directory))).digest('hex')]);
 await currentDb.query("INSERT INTO bunyan.entries(id,type,date,amount,category,party,description,method,ref) VALUES('build-guard-receipt','income','2026-12-03',123400,'تمويل المشروع','جهة تجريبية','قيد قبل تجهيز الاعتماد','نقدي','')");
 return (await currentDb.query('SELECT * FROM bunyan.entries ORDER BY id')).rows;
}
const columns=async()=>new Set((await currentDb.query("SELECT column_name FROM information_schema.columns WHERE table_schema='bunyan' AND table_name='account_devices'")).rows.map(row=>row.column_name));
const ledger=async()=>(await currentDb.query('SELECT * FROM bunyan.entries ORDER BY id')).rows;
const execute=async()=>{executed.length=0;await import(scriptUrl.href+'?build-check='+(++run));};
const initialize=async()=>{const previous=process.cwd();try{process.chdir(fileURLToPath(new URL('../',import.meta.url)));executed.length=0;await import(initializeUrl.href+'?build-check='+(++run));}finally{process.chdir(previous);}};
const admin=async(expires=Date.now()+86400000)=>currentDb.query("INSERT INTO bunyan.project_sessions(token_hash,expires,role) VALUES('isolated-admin-session',$1,'admin_user')",[expires]);
try{
 const pipelineLedger=await fresh(true),pipelineMigrations=(await currentDb.query('SELECT * FROM bunyan._migrations ORDER BY name')).rows;
 check('Production-pipeline fixture records all earlier migrations',pipelineMigrations.length,11);
 await initialize();
 check('Production initializer defers device approval columns',(await columns()).has('approval_status'),false);
 check('Production initializer does not record deferred migration',(await currentDb.query('SELECT * FROM bunyan._migrations WHERE name=$1',[migrationName])).rows.length,0);
 check('Production initializer retains all verified earlier checksums',(await currentDb.query('SELECT * FROM bunyan._migrations ORDER BY name')).rows,pipelineMigrations);
 check('Production initializer preserves financial fixture',await ledger(),pipelineLedger);
 await assert.rejects(execute(),/Sign in to the current administrator/);checks++;
 check('Prepare remains guarded after initializer with no manager',(await columns()).has('approval_status'),false);
 check('Rejected real build pipeline changes no migration records',(await currentDb.query('SELECT * FROM bunyan._migrations ORDER BY name')).rows,pipelineMigrations);
 check('Rejected real build pipeline changes no sessions',(await currentDb.query('SELECT * FROM bunyan.project_sessions')).rows.length,0);
 check('Rejected real build pipeline preserves financial rows',await ledger(),pipelineLedger);

 const noAdminLedger=await fresh();
 await assert.rejects(execute(),/Sign in to the current administrator/);checks++;
 check('No administrator rolls back additive schema',(await columns()).has('approval_status'),false);
 check('Failed rollout never records migration',(await currentDb.query('SELECT * FROM bunyan._migrations')).rows.length,0);
 check('No-admin rollback preserves financial rows',await ledger(),noAdminLedger);
 check('Advisory lock is the first transaction statement',executed[0].includes('pg_advisory_xact_lock'),true);
 check('Checksum is checked after lock before any guards',executed[1].includes("checksum<>'"+checksum+"'"),true);

 const originalLedger=await fresh();await admin();await execute();
 check('Active legacy manager permits rollout',(await columns()).has('approval_status'),true);
 check('Legacy manager continuity retained',(await currentDb.query("SELECT device_required FROM bunyan.project_sessions WHERE token_hash='isolated-admin-session'")).rows[0].device_required,false);
 check('Reviewed checksum persisted',(await currentDb.query('SELECT checksum FROM bunyan._migrations WHERE name=$1',[migrationName])).rows[0].checksum,checksum);
 check('Successful preparation preserves financial rows',await ledger(),originalLedger);
 await currentDb.query("INSERT INTO bunyan.project_sessions(token_hash,expires,role) VALUES('post-migration-session',$1,'viewer')",[Date.now()+86400000]);
 check('New sessions require approved device by default',(await currentDb.query("SELECT device_required FROM bunyan.project_sessions WHERE token_hash='post-migration-session'")).rows[0].device_required,true);
 await execute();
 check('Idempotent rerun does not grandfather new sessions',(await currentDb.query("SELECT device_required FROM bunyan.project_sessions WHERE token_hash='post-migration-session'")).rows[0].device_required,true);
 check('Rerun retains one migration record',(await currentDb.query('SELECT count(*)::int n FROM bunyan._migrations')).rows[0].n,1);
 check('Rerun preserves financial rows',await ledger(),originalLedger);
 await currentDb.query('DELETE FROM bunyan.project_sessions');await admin(Date.now()-1000);
 await assert.rejects(execute(),/Sign in to the current administrator/);checks++;
 check('Expired-manager failure preserves ledger',await ledger(),originalLedger);
 await currentDb.query('DELETE FROM bunyan.project_sessions');await admin();
 await assert.rejects(execute(),/active approved or legacy administrator session is required/);checks++;
 check('Active unapproved manager remains device-required after rejected rerun',(await currentDb.query("SELECT device_required FROM bunyan.project_sessions WHERE token_hash='isolated-admin-session'")).rows[0].device_required,true);
 check('Continuity guard failure preserves financial rows',await ledger(),originalLedger);

 const mismatchedLedger=await fresh();await admin();
 await currentDb.query('INSERT INTO bunyan._migrations(name,checksum) VALUES($1,$2)',[migrationName,'different-reviewed-source']);
 await assert.rejects(execute(),/differs from the reviewed source/);checks++;
 check('Mismatched checksum fails before any additive DDL',executed.some(statement=>/^ALTER\s|^DO \$\$ BEGIN\s*IF NOT EXISTS/s.test(statement)),false);
 check('Mismatched migration adds no device columns',(await columns()).has('approval_status'),false);
 check('Mismatched checksum record is preserved',(await currentDb.query('SELECT checksum FROM bunyan._migrations WHERE name=$1',[migrationName])).rows[0].checksum,'different-reviewed-source');
 check('Mismatched-checksum failure preserves financial rows',await ledger(),mismatchedLedger);
 console.log('PASS: '+checks+' isolated production-build migration, rollback, checksum, continuity and financial-preservation checks.');
}finally{
 await Promise.all(databases.map(database=>database.close()));delete globalThis.__deviceApprovalBuildNeon;
 for(const [key,value] of Object.entries(environment)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
}
