import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {registerHooks} from 'node:module';
import {fileURLToPath} from 'node:url';
import {PGlite} from '@electric-sql/pglite';

const name='0012_require_approved_devices.sql',directory=new URL('../postgres-migrations/',import.meta.url),script=new URL('../scripts/prepare-approved-devices.mjs',import.meta.url),initializer=new URL('../initialize.mjs',import.meta.url);
const checksum=createHash('sha256').update(readFileSync(new URL(name,directory))).digest('hex');
const environment=Object.fromEntries(['VERCEL','VERCEL_ENV','DATABASE_URL'].map(key=>[key,process.env[key]]));
const pg=new PGlite(),executed=[];let run=0,checks=0;
const check=(label,actual,expected)=>{assert.deepEqual(actual,expected,label);checks++;};
registerHooks({resolve(specifier,context,next){
 const parent=context.parentURL?.split('?')[0];
 if(specifier==='@neondatabase/serverless'&&(parent===script.href||parent===initializer.href))return {url:'data:text/javascript,export const neon=()=>globalThis.__approvedDevicesBuildNeon;',shortCircuit:true};
 return next(specifier,context);
}});
class Query{constructor(text,params=[]){Object.assign(this,{text,params});}then(resolve,reject){return pg.query(this.text,this.params).then(result=>resolve(result.rows),reject);}}
const neon=(strings,...values)=>new Query(strings.reduce((text,part,index)=>text+(index?'$'+index:'')+part,''),values);
neon.query=(text,params=[])=>new Query(text,params);
neon.transaction=queries=>pg.transaction(async transaction=>{
 const result=[];
 for(const query of queries){executed.push(query.text);result.push((await transaction.query(query.text.includes('pg_advisory_xact_lock')?'SELECT 1 AS locked':query.text,query.params)).rows);}
 return result;
});
globalThis.__approvedDevicesBuildNeon=neon;
Object.assign(process.env,{VERCEL:'1',VERCEL_ENV:'production',DATABASE_URL:'postgres://approved-devices-build.invalid/isolated'});
const execute=async()=>{executed.length=0;await import(script.href+'?isolated-check='+(++run));};
const initialize=async()=>{const previous=process.cwd();try{process.chdir(fileURLToPath(new URL('../',import.meta.url)));await import(initializer.href+'?isolated-check='+(++run));}finally{process.chdir(previous);}};
const sessions=async()=>(await pg.query('SELECT * FROM bunyan.project_sessions ORDER BY token_hash')).rows;
const ledger=async()=>(await pg.query('SELECT * FROM bunyan.entries ORDER BY id')).rows;
const migrations=async()=>(await pg.query('SELECT * FROM bunyan._migrations ORDER BY name')).rows;
const manager='a'.repeat(64),owner='b'.repeat(64),rejected='c'.repeat(64),foreign='d'.repeat(64),future=Date.now()+86400000;
async function session(token,role,userId,deviceId,required=true,expires=future){await pg.query('INSERT INTO bunyan.project_sessions(token_hash,expires,role,user_id,device_id,device_required) VALUES($1,$2,$3,$4,$5,$6)',[token,expires,role,userId,deviceId,required]);}
try{
 const prior=readdirSync(directory).filter(file=>file.endsWith('.sql')&&file<name).sort();
 await pg.exec('BEGIN;'+prior.map(file=>readFileSync(new URL(file,directory),'utf8').replaceAll('--> statement-breakpoint','')).join('\n')+'\nCREATE TABLE bunyan._migrations(name text PRIMARY KEY,checksum text NOT NULL);COMMIT;');
 for(const file of prior)await pg.query('INSERT INTO bunyan._migrations(name,checksum) VALUES($1,$2)',[file,createHash('sha256').update(readFileSync(new URL(file,directory))).digest('hex')]);
 for(const [id,user,status] of [[manager,'project-admin','approved'],[owner,'legacy-owner','approved'],[rejected,'legacy-owner','rejected'],[foreign,'different-account','approved']])await pg.query("INSERT INTO bunyan.account_devices(id,user_id,name,device,browser,os,model,first_seen_at,last_seen_at,approval_status) VALUES($1,$2,'حساب تجريبي','هاتف','Chrome','Android','اختبار','2026-12-03','2026-12-03',$3)",[id,user,status]);
 await session('legacy-admin','admin_user',null,null,false);
 await session('legacy-owner','viewer',null,null,false);
 await session('valid-owner','viewer',null,owner,false);
 await session('rejected-owner','viewer',null,rejected);
 await session('foreign-owner','viewer',null,foreign);
 await session('shadow-admin','admin_user','named-user',manager);
 await pg.query("INSERT INTO bunyan.entries(id,type,date,amount,category,party,description,method,ref) VALUES('strict-device-financial-fixture','income','2026-12-03',123400,'تمويل المشروع','جهة تجريبية','قيد محمي من ترحيل الأجهزة','نقدي','')");
 const financialBefore=await ledger(),sessionsBefore=await sessions(),migrationsBefore=await migrations();
 check('Fixture includes checksummed migrations0through11',migrationsBefore.length,12);
 await initialize();
 check('Initializer defers0012cleanup',await sessions(),sessionsBefore);
 check('Initializer does not record0012',await migrations(),migrationsBefore);
 check('Initializer preserves financial rows',await ledger(),financialBefore);
 await assert.rejects(execute(),/Open Bunyan on your current administrator device before enabling approved-device-only access/);checks++;
 check('Legacy or named-user admin-shaped sessions cannot satisfy continuity',await sessions(),sessionsBefore);
 check('Failed rollout records no migration',await migrations(),migrationsBefore);
 check('Failed rollout preserves ledger',await ledger(),financialBefore);
 check('Advisory lock occurs before checksum and approval guards',executed[0].includes('pg_advisory_xact_lock')&&executed[1].includes("checksum<>'"+checksum+"'")&&executed[2].includes('device_required=true'),true);
 check('Failed approval guard runs before cleanup SQL',executed.some(text=>/^DELETE|^UPDATE|^ALTER/.test(text)),false);

 await session('valid-manager','admin_user',null,manager);await execute();
 const remaining=await sessions();
 check('Strict cleanup keeps only approved account-matched sessions',remaining.map(row=>row.token_hash),['valid-manager','valid-owner']);
 check('All retained sessions require their approved browser',remaining.every(row=>row.device_required===true&&row.device_id),true);
 check('Manager remains bound to approved administrator device',remaining.find(row=>row.token_hash==='valid-manager').device_id,manager);
 check('Owner bound to approved device remains usable',remaining.find(row=>row.token_hash==='valid-owner').device_id,owner);
 check('Strict cleanup records exact reviewed checksum',(await migrations()).find(row=>row.name===name).checksum,checksum);
 check('Strict cleanup never modifies financial rows',await ledger(),financialBefore);
 await pg.query("INSERT INTO bunyan.project_sessions(token_hash,expires,role) VALUES('new-unbound-session',$1,'viewer')",[future]);
 check('New sessions retain required-device default',(await sessions()).find(row=>row.token_hash==='new-unbound-session').device_required,true);
 await execute();
 check('Rerun removes subsequently unbound sessions',(await sessions()).map(row=>row.token_hash),['valid-manager','valid-owner']);
 check('Rerun keeps one migration record',(await migrations()).filter(row=>row.name===name).length,1);
 check('Rerun preserves financial rows',await ledger(),financialBefore);
 const approvedSessions=await sessions();await execute();check('A clean rerun is idempotent',await sessions(),approvedSessions);

 await pg.query("UPDATE bunyan.project_sessions SET expires=$1 WHERE token_hash='valid-manager'",[Date.now()-1000]);
 const expiredSessions=await sessions();await assert.rejects(execute(),/Open Bunyan on your current administrator device/);checks++;
 check('Expired approved manager cannot enable cleanup',await sessions(),expiredSessions);
 await pg.query("UPDATE bunyan.project_sessions SET expires=$1 WHERE token_hash='valid-manager'",[future]);
 await pg.query('UPDATE bunyan._migrations SET checksum=$1 WHERE name=$2',['different-reviewed-source',name]);
 await session('checksum-preserved-unbound','viewer',null,null,false);
 const checksumSessions=await sessions(),checksumMigrations=await migrations();
 await assert.rejects(execute(),/differs from the reviewed source/);checks++;
 check('Checksum mismatch prevents cleanup',await sessions(),checksumSessions);
 check('Checksum mismatch preserves recorded migration',await migrations(),checksumMigrations);
 check('Checksum mismatch fails before approval guard or cleanup',executed.length,2);
 check('All build failure paths preserve financial rows',await ledger(),financialBefore);
 console.log('PASS: '+checks+' isolated approved-device-only build, initializer, continuity, session-cleanup and financial-preservation checks.');
}finally{
 await pg.close();delete globalThis.__approvedDevicesBuildNeon;
 for(const [key,value] of Object.entries(environment)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
}
