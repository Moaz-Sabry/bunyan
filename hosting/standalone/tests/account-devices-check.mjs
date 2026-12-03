import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {fileURLToPath} from 'node:url';
import {pbkdf2Sync} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';

// Real application routes run against a disposable PostgreSQL database, never production.
const app=fileURLToPath(new URL('../',import.meta.url)),pg=new PGlite(),checks=[];
const check=(name,actual,expected)=>{assert.deepEqual(actual,expected,name);checks.push(name)};
async function execute(client,query){return client.query(query.text,query.params,{rowMode:query.options?.arrayMode?'array':'object'})}
class LazyQuery{constructor(text,params,options){Object.assign(this,{text,params,options})}then(resolve,reject){return execute(pg,this).then(resolve,reject)}}
globalThis.__accountDevicesNeon=Object.assign(()=>{},{query:(text,params=[],options)=>new LazyQuery(text,params,options),transaction:items=>pg.transaction(async tx=>{const rows=[];for(const item of items)rows.push(await execute(tx,item));return rows})});
globalThis.__accountDevicesPush={sendNotification:async()=>({statusCode:201})};
registerHooks({resolve(specifier,context,next){
 if(specifier==='@neondatabase/serverless'&&context.parentURL?.endsWith('/db/index.ts'))return {url:'data:text/javascript,export const neon=()=>globalThis.__accountDevicesNeon;',shortCircuit:true};
 if(specifier==='web-push')return {url:'data:text/javascript,export default globalThis.__accountDevicesPush;',shortCircuit:true};
 try{return next(specifier,context)}catch(error){if(error.code==='ERR_UNSUPPORTED_DIR_IMPORT')return next(specifier+'/index.ts',context);if(error.code==='ERR_MODULE_NOT_FOUND'&&specifier.startsWith('.')&&!/\.[a-z]+$/i.test(specifier))return next(specifier+'.ts',context);throw error}
}});
const legacyHash=(password,salt)=>pbkdf2Sync(password,salt,100000,32,'sha256').toString('hex');
Object.assign(process.env,{DATABASE_URL:'postgres://account-devices-test.invalid/isolated',VERCEL:'1',PROJECT_ADMIN_USERNAME:'devices-admin',PROJECT_ADMIN_DISPLAY_NAME:'مدير اختبار الأجهزة',PROJECT_ADMIN_LOGIN_SALT:'devices-admin-salt',PROJECT_ADMIN_LOGIN_HASH:legacyHash('Admin-Devices-Only!','devices-admin-salt'),PROJECT_VIEWER_USERNAME:'devices-owner',PROJECT_VIEWER_PASSWORD_SALT:'devices-owner-salt',PROJECT_VIEWER_PASSWORD_HASH:legacyHash('Owner-Devices-Only!','devices-owner-salt'),VAPID_PUBLIC_KEY:'devices-test-public',VAPID_PRIVATE_KEY:'devices-test-private'});
delete process.env.PROJECT_ADMIN_CREDENTIAL_REVISION;
const api={};for(const [name,path] of Object.entries({access:'project/access',users:'users',devices:'devices',current:'devices/current',subscription:'notifications/subscription'}))api[name]=await import(new URL('../app/api/'+path+'/route.ts',import.meta.url));
const {digest,hashPassword}=await import('../lib/auth-crypto.ts');
const {passkeyAccount}=await import('../lib/passkey-account.ts');
const origin='https://devices.example';
const android='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36';
const windows='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';
const client=(ua=android,model='"Pixel 8"')=>({cookies:new Map(),ua,model});
function absorb(jar,response){
 const headers=response.headers.getSetCookie?.()||[response.headers.get('set-cookie')||''];
 for(const header of headers)for(const item of header.split(/,(?=\s*bunyan_)/)){
  const pair=item.trim().split(';')[0],equal=pair.indexOf('=');if(equal<0)continue;
  const key=pair.slice(0,equal),value=pair.slice(equal+1);if(!value||/Max-Age=0(?:;|$)/i.test(item))jar.cookies.delete(key);else jar.cookies.set(key,value);
 }
}
async function request(route,method='GET',body,{jar,otherOrigin=origin,headers={}}={}){
 const paths={access:'project/access',current:'devices/current',subscription:'notifications/subscription'};
 const response=await api[route][method](new Request(origin+'/api/'+(paths[route]||route),{method,headers:{origin:otherOrigin,'x-vercel-forwarded-for':'192.0.2.44',...(jar?{'user-agent':jar.ua,'sec-ch-ua-model':jar.model,cookie:[...jar.cookies].map(([k,v])=>k+'='+v).join('; ')}:{}),...(body!==undefined?{'content-type':'application/json'}:{}),...headers},...(body!==undefined?{body:JSON.stringify(body)}:{})}));
 if(jar)absorb(jar,response);return response;
}
const loginSetCookies=new WeakMap();
async function login(jar,username,password){
 let response=await request('access','POST',{action:'login',username,password},{jar});
 if(response.status!==403||(await response.clone().json()).code!=='DEVICE_NOT_APPROVED')return response;
 const firstCookies=response.headers.getSetCookie?.()||[],token=jar.cookies.get('bunyan_device');assert(token,'Pending disposable login must identify its browser');
 // The test administrator explicitly approves only this disposable requested browser.
 const matches=[];for(const row of (await pg.query("SELECT id,user_id FROM bunyan.account_devices WHERE approval_status='pending'")).rows)if(row.id===await digest(row.user_id+'\n'+token))matches.push(row);
 assert.equal(matches.length,1,'Only the requested disposable browser is approved');
 await pg.query("UPDATE bunyan.account_devices SET approval_status='approved',approval_version=approval_version+1,decided_at=$1,decided_by='test-fixture-admin' WHERE id=$2 AND approval_status='pending'",[new Date().toISOString(),matches[0].id]);
 response=await request('access','POST',{action:'login',username,password},{jar});loginSetCookies.set(response,[...firstCookies,...(response.headers.getSetCookie?.()||[])]);return response;
}
const deviceSubscription=suffix=>({endpoint:'https://fcm.googleapis.com/fcm/send/devices-test-'+suffix,keys:{p256dh:Buffer.alloc(65,3).toString('base64url'),auth:Buffer.alloc(16,4).toString('base64url')}});
const report=async jar=>{const r=await request('devices','GET',undefined,{jar});assert.equal(r.status,200,'Admin device report succeeds');return r.json()};
const account=(data,id)=>{const found=data.accounts.find(a=>a.id===id);assert(found,'Missing account '+id);return found};
try{
 const migrations=readdirSync(app+'/postgres-migrations').filter(n=>n.endsWith('.sql')).sort();
 const feature=migrations.filter(n=>/^001[0123]_/.test(n)),existing=migrations.filter(n=>!feature.includes(n));assert.equal(feature.filter(n=>/account_devices/.test(n)).length,1,'Exactly one additive account device migration');assert.equal(feature.filter(n=>/device_approval/.test(n)).length,1,'Exactly one additive device approval migration');
 await pg.exec('BEGIN;'+existing.map(n=>readFileSync(app+'/postgres-migrations/'+n,'utf8').replaceAll('--> statement-breakpoint','')).join('\n')+'COMMIT;');
 await pg.query("INSERT INTO bunyan.entries(id,type,date,amount,category,party,description,method,ref,payment_allocations,duplicate_key) VALUES('device-receipt','income','2026-12-01',100000,'تمويل المشروع','جهة اختبار','رصيد قبل إضافة الأجهزة','نقدي','', '[]'::jsonb,'')");
 await pg.query("INSERT INTO bunyan.entries(id,type,date,amount,category,party,description,method,ref,payment_allocations,duplicate_key) VALUES('device-expense','expense','2026-12-01',25000,'أعمال المحارة — مصنعيات','عامل اختبار','مصروف قبل إضافة الأجهزة','نقدي','', '[{\"paymentId\":\"device-receipt\",\"amount\":25000}]'::jsonb,'devices-expense')");
 await pg.query("INSERT INTO bunyan.passkeys(id,user_id,public_key,counter,credential_version,created_at) VALUES('legacy-secret-credential','legacy-owner','legacy-secret-public-key',0,'old-version','2026-11-30T08:00:00.000Z')");
 await pg.query("INSERT INTO bunyan.push_subscriptions(id,user_id,session_hash,endpoint,p256dh,auth,created_at) VALUES('legacy-push-id','legacy-owner','legacy-secret-session','https://fcm.googleapis.com/fcm/send/legacy-secret-endpoint','legacy-p256-secret','legacy-auth-secret','2026-11-30T08:00:00.000Z')");
 const legacyPushToken='b'.repeat(64);await pg.query('INSERT INTO bunyan.project_sessions(token_hash,expires,role) VALUES($1,$2,$3)',[await digest(legacyPushToken),Date.now()+60000,'viewer']);
 const financialBefore=(await pg.query('SELECT * FROM bunyan.entries ORDER BY id')).rows;
 await pg.exec('BEGIN;'+feature.map(n=>readFileSync(app+'/postgres-migrations/'+n,'utf8').replaceAll('--> statement-breakpoint','')).join('\n')+'COMMIT;');
 check('Strict cleanup revokes the old unbound session',(await pg.query('SELECT count(*) n FROM bunyan.project_sessions WHERE token_hash=$1',[await digest(legacyPushToken)])).rows[0].n,0);
 check('Migration retains every financial field',(await pg.query('SELECT * FROM bunyan.entries ORDER BY id')).rows,financialBefore);
 check('Existing passkey is unlinked, not guessed',(await pg.query("SELECT device_id FROM bunyan.passkeys WHERE id='legacy-secret-credential'")).rows[0].device_id,null);
 check('Existing subscription is unlinked, not guessed',(await pg.query("SELECT device_id FROM bunyan.push_subscriptions WHERE id='legacy-push-id'")).rows[0].device_id,null);
 check('Anonymous cannot inspect account devices',(await request('devices')).status,401);
 check('Anonymous cannot report a device',(await request('current','POST',{permission:'granted'})).status,401);
 // An explicitly approved, device-bound manager is the disposable fixture authority.
 const admin=client(windows,''),owner=client(),managerToken='c'.repeat(64),managerBrowser='d'.repeat(64),managerId=await digest('project-admin\n'+managerBrowser),managerAt=new Date().toISOString();
 await pg.query("INSERT INTO bunyan.account_devices(id,user_id,name,device,browser,os,model,first_seen_at,last_seen_at,approval_status,approval_version,decided_at,decided_by) VALUES($1,'project-admin','مدير اختبار الأجهزة','كمبيوتر','Chrome','Windows','غير متاح',$2,$2,'approved',1,$2,'test-fixture-admin')",[managerId,managerAt]);
 await pg.query("INSERT INTO bunyan.project_sessions(token_hash,expires,role,device_id,device_required) VALUES($1,$2,'admin_user',$3,true)",[await digest(managerToken),Date.now()+1728000000,managerId]);admin.cookies.set('bunyan_project_session',managerToken);admin.cookies.set('bunyan_device',managerBrowser);
 let response=await login(admin,'devices-admin','Admin-Devices-Only!');check('Administrator login succeeds',response.status,200);
 response=await login(owner,'devices-owner','Owner-Devices-Only!');check('Owner login succeeds',response.status,200);
 const setCookies=loginSetCookies.get(response)||response.headers.getSetCookie?.()||[];
 check('Device and login cookies remain separate',setCookies.length>=2,true);
 check('Login issued a persistent device cookie',/^[a-f0-9]{64}$/.test(owner.cookies.get('bunyan_device')||''),true);
 check('Device cookie is HttpOnly',setCookies.some(c=>c.startsWith('bunyan_device=')&&c.includes('HttpOnly')),true);
 check('Device cookie is Secure over HTTPS',setCookies.some(c=>c.startsWith('bunyan_device=')&&c.includes('Secure')),true);
 check('Owner cannot inspect other accounts',(await request('devices','GET',undefined,{jar:owner})).status,403);
 check('Cross-origin heartbeat rejected',(await request('current','POST',{permission:'granted'},{jar:owner,otherOrigin:'https://untrusted.example'})).status,403);
 check('Anonymous cross-origin heartbeat rejected',(await request('current','POST',{permission:'granted'},{otherOrigin:'https://untrusted.example'})).status,403);
 check('Heartbeat cannot target a supplied account',(await request('current','POST',{permission:'granted',userId:'project-admin'},{jar:owner})).status,400);
 check('Heartbeat rejects fabricated permission',(await request('current','POST',{permission:'always-on'},{jar:owner})).status,400);
 response=await request('current','POST',{permission:'granted'},{jar:owner});check('Authenticated heartbeat works',response.status,200);
 let data=await report(admin),ownerReport=account(data,'legacy-owner');assert(ownerReport.devices.length>=1);
 let ownerDevice=ownerReport.devices.find(d=>d.lastLoginMethod==='password');assert(ownerDevice,'Password login is attributed to a tracked browser');
 check('Device category is parsed from request',ownerDevice.device,'هاتف');check('Browser parsed from request',ownerDevice.browser,'Chrome');check('OS parsed from request',ownerDevice.os,'Android');check('Model is only reported when supplied',ownerDevice.model,'Pixel 8');
 check('Actual login date exists',Number.isFinite(Date.parse(ownerDevice.lastLoginAt)),true);check('Observation date exists',Number.isFinite(Date.parse(ownerDevice.lastSeenAt)),true);
 await request('current','POST',{permission:'granted'},{jar:owner,headers:{'x-vercel-ip-country':'EG','x-vercel-ip-city':encodeURIComponent('القاهرة'),'x-vercel-forwarded-for':'192.0.2.42'}});
 const networkDevice=account(await report(admin),'legacy-owner').devices.find(d=>d.id===ownerDevice.id);
 check('Admin sees last connection country',networkDevice.country,'EG');check('Admin sees decoded approximate city',networkDevice.city,'القاهرة');check('Admin sees validated connection IP',networkDevice.ip,'192.0.2.42');
 await request('current','POST',{permission:'granted'},{jar:owner,headers:{'x-vercel-forwarded-for':'192.0.2.42'}});check('Missing network hints retain last reported city',account(await report(admin),'legacy-owner').devices.find(d=>d.id===ownerDevice.id).city,'القاهرة');
 const deviceId=ownerDevice.id,deviceCookie=owner.cookies.get('bunyan_device'),ownerSession=owner.cookies.get('bunyan_project_session');
 const countBefore=ownerReport.devices.length;await request('current','POST',{permission:'granted'},{jar:owner});check('Repeat heartbeat retains same browser',account(await report(admin),'legacy-owner').devices.length,countBefore);
 const oldPermissionCheck='2000-01-01T00:00:00.000Z';
 await pg.query('UPDATE bunyan.account_devices SET last_seen_at=$1,permission_checked_at=$2 WHERE id=$3',[new Date().toISOString(),oldPermissionCheck,deviceId]);
 owner.model='';await request('current','POST',{permission:'granted'},{jar:owner});
 let refreshedDevice=account(await report(admin),'legacy-owner').devices.find(d=>d.id===deviceId);
 check('Same-permission refresh advances stale permission timestamp even after GET presence update',refreshedDevice.permissionCheckedAt!==oldPermissionCheck,true);
 check('A missing later model hint retains the previously supplied model',refreshedDevice.model,'Pixel 8');owner.model='"Pixel 8"';
 const validOwner=await passkeyAccount('legacy-owner');assert(validOwner);
 await pg.query("UPDATE bunyan.passkeys SET credential_version=$1 WHERE id='legacy-secret-credential'",[validOwner.version]);
 await pg.query("UPDATE bunyan.push_subscriptions SET session_hash=$1 WHERE id='legacy-push-id'",[await digest(legacyPushToken)]);
 data=await report(admin);ownerReport=account(data,'legacy-owner');check('Legacy valid credential counted at account level',ownerReport.passkeyCount,1);check('Legacy credential mapping remains unknown',ownerReport.unlinkedPasskeys,1);check('Unbound historical subscription cannot remain active',ownerReport.unlinkedPushSubscriptions,0);
 await pg.query("INSERT INTO bunyan.passkeys(id,user_id,public_key,counter,credential_version,created_at,device_id) VALUES('linked-secret-credential','legacy-owner','linked-secret-public-key',0,$1,'2026-12-01T10:00:00.000Z',$2)",[validOwner.version,deviceId]);
 data=await report(admin);ownerDevice=account(data,'legacy-owner').devices.find(d=>d.id===deviceId);check('Linked valid passkey marked enabled',ownerDevice.passkeyStatus,'enabled');
 const subscription=deviceSubscription('current-browser');response=await request('subscription','POST',{subscription},{jar:owner});check('Owner push opt-in succeeds',response.status,200);
 data=await report(admin);ownerDevice=account(data,'legacy-owner').devices.find(d=>d.id===deviceId);check('Linked active subscription marked enabled',ownerDevice.pushStatus,'enabled');
 await request('current','POST',{permission:'denied'},{jar:owner});data=await report(admin);check('Last reported denied permission overrides saved subscription',account(data,'legacy-owner').devices.find(d=>d.id===deviceId).pushStatus,'permission_denied');
 await request('current','POST',{permission:'granted'},{jar:owner});
 await pg.query('UPDATE bunyan.project_sessions SET expires=$1 WHERE token_hash=$2',[Date.now()-1,await digest(ownerSession)]);
 data=await report(admin);check('Expired session is not an active push subscription',account(data,'legacy-owner').devices.find(d=>d.id===deviceId).pushStatus,'disabled');
 response=await login(owner,'devices-owner','Owner-Devices-Only!');check('Owner re-login succeeds',response.status,200);check('Same browser keeps its device cookie after re-login',owner.cookies.get('bunyan_device'),deviceCookie);
 await request('subscription','POST',{subscription},{jar:owner});check('Re-enabled subscription tied to new active session',account(await report(admin),'legacy-owner').devices.find(d=>d.id===deviceId).pushStatus,'enabled');
 await request('access','POST',{action:'lock'},{jar:owner});data=await report(admin);check('Logout revokes active push status',account(data,'legacy-owner').devices.find(d=>d.id===deviceId).pushStatus,'disabled');
 await pg.query("INSERT INTO bunyan.push_subscriptions(id,user_id,session_hash,endpoint,p256dh,auth,created_at,device_id) VALUES('cross-account-test','legacy-owner',$1,'https://fcm.googleapis.com/fcm/send/cross-account-test','test-public','test-auth',$2,$3)",[await digest(admin.cookies.get('bunyan_project_session')),new Date().toISOString(),deviceId]);
 check('A subscription bound to another account session is not active',account(await report(admin),'legacy-owner').devices.find(d=>d.id===deviceId).pushStatus,'disabled');
 await pg.query("DELETE FROM bunyan.push_subscriptions WHERE id='cross-account-test'");
 response=await login(owner,'devices-owner','Owner-Devices-Only!');check('Owner can log in again',response.status,200);
 const sharedBrowser=client();sharedBrowser.cookies.set('bunyan_device',deviceCookie);response=await login(sharedBrowser,'devices-admin','Admin-Devices-Only!');check('Different account login on shared browser succeeds',response.status,200);
 data=await report(admin);const adminDevices=account(data,'project-admin').devices;check('Browser identifier is scoped to each account',adminDevices.some(d=>d.id===deviceId),false);check('Shared browser cannot reassign owner device',account(data,'legacy-owner').devices.some(d=>d.id===deviceId),true);
 const staleAccount=await passkeyAccount('legacy-owner');const oldCredentials=(await pg.query("SELECT * FROM bunyan.account_credentials WHERE subject='legacy-owner'")).rows[0];
 await pg.query("UPDATE bunyan.account_credentials SET password_hash=$1 WHERE subject='legacy-owner'",[await hashPassword('New-Owner-Devices-Only!','new-owner-devices-salt')]);
 data=await report(admin);check('Password revision invalidates previous passkeys',account(data,'legacy-owner').passkeyCount,0);check('Invalidated device passkey is no longer enabled',account(data,'legacy-owner').devices.find(d=>d.id===deviceId).passkeyStatus==='enabled',false);
 await pg.query("UPDATE bunyan.account_credentials SET password_hash=$1 WHERE subject='legacy-owner'",[oldCredentials.password_hash]);assert.equal((await passkeyAccount('legacy-owner')).version,staleAccount.version);
 for(const [suffix,canAdd] of [['viewer',false],['editor',true]]){
  const user={username:'device-'+suffix,name:'حساب '+suffix,password:'User-Devices-Only!',canAdd,canEdit:false,active:true};
  check('Create '+suffix+' account',(await request('users','POST',user,{jar:admin})).status,200);
  const userClient=client(windows,'');response=await login(userClient,user.username,user.password);check(suffix+' login retains valid response',response.status,200);check(suffix+' login retains its device cookie',!!userClient.cookies.get('bunyan_device'),true);check(suffix+' cannot read admin device report',(await request('devices','GET',undefined,{jar:userClient})).status,403);check(suffix+' can report only its own device',(await request('current','POST',{permission:'default'},{jar:userClient})).status,200);
 }
 const existingSession=client(windows,'');const token='a'.repeat(64);existingSession.cookies.set('bunyan_project_session',token);await pg.query('INSERT INTO bunyan.project_sessions(token_hash,expires,role,device_required) VALUES($1,$2,$3,false)',[await digest(token),Date.now()+60000,'viewer']);
 const devicesBeforeOldSession=(await pg.query('SELECT id,approval_status FROM bunyan.account_devices ORDER BY id')).rows;
 response=await request('access','GET',undefined,{jar:existingSession});check('Old unbound session remains locked',(await response.json()).unlocked,false);check('Denied old session gets no browser cookie',!!existingSession.cookies.get('bunyan_device'),false);
 check('Old session never approves or observes a browser',(await pg.query('SELECT id,approval_status FROM bunyan.account_devices ORDER BY id')).rows,devicesBeforeOldSession);
 data=await report(admin);check('Denied old session fabricates no historical observation',account(data,'legacy-owner').devices.some(d=>d.lastLoginAt===null&&d.os==='Windows'),false);
 await pg.query("INSERT INTO bunyan.legacy_owner_access(id,name,can_add,can_edit,active) VALUES(1,'المالك',true,true,false) ON CONFLICT(id) DO UPDATE SET active=false");
 check('Disabled owner cannot report a device',(await request('current','POST',{permission:'granted'},{jar:owner})).status,401);
 const inactiveOwner=account(await report(admin),'legacy-owner');check('Disabled account remains labelled inactive for administrator',inactiveOwner.active,false);check('Disabled account has no active credential count',inactiveOwner.passkeyCount,0);check('Disabled account has no enabled push device',inactiveOwner.devices.some(d=>d.pushStatus==='enabled'),false);
 await pg.query('UPDATE bunyan.legacy_owner_access SET active=true WHERE id=1');
 const serialized=JSON.stringify(data);for(const secret of ['legacy-secret-credential','linked-secret-credential','legacy-secret-public-key','linked-secret-public-key','legacy-secret-session','legacy-secret-endpoint','legacy-p256-secret','legacy-auth-secret',subscription.endpoint,ownerSession,deviceCookie,process.env.VAPID_PRIVATE_KEY])check('Report does not disclose '+secret.slice(0,24),serialized.includes(secret),false);
 for(const accountRow of data.accounts)for(const device of accountRow.devices)for(const field of ['publicKey','public_key','credentialVersion','credential_version','sessionHash','session_hash','endpoint','p256dh','auth','lastPasskeyId','last_passkey_id','userAgent','user_agent'])check('Device omits private field '+field,Object.hasOwn(device,field),false);
 check('Device tracking never changes the financial ledger',(await pg.query('SELECT * FROM bunyan.entries ORDER BY id')).rows,financialBefore);
 console.log(`PASS: ${checks.length} account-device privacy, authorization, migration, tracking, status and financial-preservation assertions.`);
}finally{await pg.close()}
