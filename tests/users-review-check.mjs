import {pbkdf2Sync} from 'node:crypto';
import {createRequire} from 'node:module';
import {readdirSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),wranglerRequire=createRequire(require.resolve('wrangler/package.json'));
const {Miniflare}=wranglerRequire('miniflare');
const hash=(p,s)=>pbkdf2Sync(p,s,100000,32,'sha256').toString('hex');
const mf=new Miniflare({modules:readdirSync('dist/server',{recursive:true}).filter(f=>f.endsWith('.js')).sort((a,b)=>a==='index.js'?-1:b==='index.js'?1:a.localeCompare(b)).map(f=>({type:'ESModule',path:resolve('dist/server',f)})),modulesRoot:resolve('dist/server'),compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],bindings:{PROJECT_ADMIN_EMAIL:'admin@example.test',PROJECT_ADMIN_USERNAME:'test-admin',PROJECT_ADMIN_LOGIN_SALT:'admin-test-salt',PROJECT_ADMIN_LOGIN_HASH:hash('Admin-User-Test!','admin-test-salt'),PROJECT_VIEWER_USERNAME:'test-owner',PROJECT_VIEWER_PASSWORD_SALT:'owner-test-salt',PROJECT_VIEWER_PASSWORD_HASH:hash('Owner-Test-Only!','owner-test-salt')},r2Buckets:['BUCKET'],d1Databases:['DB'],d1Persist:process.env.BUNYAN_TEST_DB||false,cachePersist:false,kvPersist:false});
const origin='https://users-tests.local';
async function request(cookie,path,method='GET',body){return mf.dispatchFetch(origin+path,{method,headers:{Origin:origin,...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})})}
async function login(username,password){const r=await request('','/api/project/access','POST',{action:'login',username,password});assert.equal(r.status,200,await r.clone().text());return r.headers.get('Set-Cookie').split(';')[0]}
async function json(cookie,path,method='GET',body,status=200){const r=await request(cookie,path,method,body),v=await r.json();assert.equal(r.status,status,JSON.stringify(v));return v}
try{
 const db=await mf.getD1Database('DB');
 for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())for(const statement of readFileSync('drizzle/'+file,'utf8').split('--> statement-breakpoint').filter(s=>s.trim()))await db.prepare(statement).run();
 const admin=await login('test-admin','Admin-User-Test!'),owner=await login('test-owner','Owner-Test-Only!');
 assert.equal((await request('','/api/entries')).status,401);
 const accessLog=await json(admin,'/api/audit');assert.ok(accessLog.items.some(e=>e.action==='login'&&e.actorName==='test-admin'&&Number.isFinite(Date.parse(e.occurredAt))));assert.ok(accessLog.items.some(e=>e.action==='login'&&e.actorName==='test-owner'));
 const identity=await json(owner,'/api/project/access');assert.equal(identity.role,'editor');assert.equal(identity.identity.name,'المالك');
 assert.equal((await request(owner,'/api/users')).status,403);assert.equal((await request(owner,'/api/audit')).status,403);
 const entry={type:'expense',date:'2026-11-05',amount:100000,category:'أعمال الكهرباء — مصنعيات',party:'أحمد',description:'مصنعية الدور الأول',method:'نقدي',ref:''};

 for(const c of [admin,owner]){await json(c,'/api/entries','POST',{...entry,description:''},400);await json(c,'/api/entries','POST',{...entry,description:'   '},400);}
 const oldMethod='مدفوع سابقًا قبل الرصيد الافتتاحي';
 const opening=await json(admin,'/api/entries','POST',{...entry,type:'opening',category:'تمويل المشروع',date:'2026-10-30',description:'رصيد بداية الاختبار',amount:602000});
 const preHistory=await json(admin,'/api/entries');
 const oldPaid=await json(owner,'/api/entries','POST',{...entry,date:'2026-09-10',amount:500000,party:'مصروف سابق بواسطة المالك',method:oldMethod});
 assert.equal(oldPaid.reviewStatus,'pending');assert.equal(oldPaid.createdBy,'المالك');assert.equal(oldPaid.paymentId,null);assert.deepEqual(oldPaid.paymentAllocations,[]);
 const afterHistory=await json(admin,'/api/entries');
 const cashBalance=rows=>rows.reduce((n,e)=>n+(['income','opening'].includes(e.type)?e.amount:e.type==='expense'&&![oldMethod,'مدفوع خارج رصيد المشروع'].includes(e.method)?-e.amount:0),0);
 assert.equal(cashBalance(afterHistory),cashBalance(preHistory),'owner old-paid expense increases cost without deducting cash');
 assert.equal(afterHistory.filter(e=>e.type==='expense').reduce((n,e)=>n+e.amount,0)-preHistory.filter(e=>e.type==='expense').reduce((n,e)=>n+e.amount,0),500000);
 await json(owner,'/api/entries','POST',{...entry,date:'2026-09-11',method:oldMethod,paymentId:opening.id},400);
 const receipt=await json(admin,'/api/entries','POST',{...entry,type:'income',category:'تمويل المشروع',description:'دفعة اختبار الصلاحيات'});
 await json(owner,'/api/entries','POST',{...entry,type:'income',category:'تمويل المشروع'},403);
 await json(owner,'/api/entries','POST',{...receipt,description:'تعديل دفعة ممنوع'},403);
 await json(owner,'/api/entries','POST',{...receipt,type:'expense',category:entry.category},403);
 const first=await json(admin,'/api/entries','POST',entry);assert.equal(first.reviewStatus,'reviewed');assert.equal(first.createdBy,'معاذ');
 await json(owner,'/api/entries','POST',{...first,type:'income',category:'تمويل المشروع'},403);
 const dupe=await json(owner,'/api/entries','POST',entry,409);assert.equal(dupe.code,'SIMILAR_EXPENSE');assert.equal(dupe.duplicates[0].id,first.id);
 await json(owner,'/api/entries','POST',{...entry,allowDuplicate:true},409);
 const different=await json(owner,'/api/entries','POST',{...entry,amount:200000});assert.equal(different.createdBy,'المالك');assert.equal(different.reviewStatus,'pending');
 const approved=await json(admin,'/api/entries/review','POST',{id:different.id,version:different.version,reviewed:true,confirmed:true});assert.equal(approved.amount,different.amount);assert.equal(approved.reviewStatus,'reviewed');
 assert.equal((await request(owner,'/api/entries/review','POST',{id:first.id,version:first.version,reviewed:true,confirmed:true})).status,403);
 const edited=await json(owner,'/api/entries','POST',{...approved,description:'تعديل المالك'});assert.equal(edited.reviewStatus,'pending');assert.equal(edited.createdBy,'المالك');assert.equal(edited.updatedBy,'المالك');
 await json(owner,'/api/entries','POST',{...approved,description:'قديم'},409);
 const changedByOwner=await json(owner,'/api/entries','POST',{...first,description:'عدّل المالك مصروف معاذ'});assert.equal(changedByOwner.createdBy,'معاذ');assert.equal(changedByOwner.reviewStatus,'pending');
 const override=await json(owner,'/api/entries','POST',{...entry,allowDuplicate:true,duplicateIds:[first.id]});assert.equal(override.reviewStatus,'pending');
 const amountOnly=await json(owner,'/api/entries','POST',{...entry,party:'مورد آخر'});assert.equal(amountOnly.amount,first.amount);
 const raceBody={...entry,amount:888888,party:'تزامن الاختبار'};
 const raced=await Promise.all([request(admin,'/api/entries','POST',raceBody),request(owner,'/api/entries','POST',raceBody)]);
 assert.deepEqual(raced.map(r=>r.status).sort(),[200,409]);const raceWarning=raced.find(r=>r.status===409);assert.equal((await raceWarning.json()).code,'SIMILAR_EXPENSE');
 await json(owner,'/api/entries','DELETE',{id:different.id,version:edited.version},403);
 await json(owner,'/api/entries','POST',{...entry,type:'opening'},403);
 // Identity and privilege fields from clients must not override authenticated user.
 const spoofed=await json(owner,'/api/entries','POST',{...entry,party:'اختبار الهوية',createdBy:'معاذ',createdById:'project-admin',reviewStatus:'reviewed'});assert.equal(spoofed.createdBy,'المالك');assert.equal(spoofed.reviewStatus,'pending');
 const user={username:'cashier',name:'موظف الحساب',password:'Account-Test-Only!',canAdd:true,canEdit:false,active:true};
 await json(admin,'/api/users','POST',user);const cashier=await login('cashier',user.password);const users=await json(admin,'/api/users');const created=users.items.find(u=>u.username==='cashier');assert.ok(created);assert.ok(!JSON.stringify(users).includes('passwordHash'));
 const byCashier=await json(cashier,'/api/entries','POST',{...entry,party:'إضافة الموظف'});assert.equal(byCashier.createdBy,user.name);
 await json(cashier,'/api/entries','POST',{...byCashier,description:'غير مسموح'},403);
 await json(cashier,'/api/users','POST',{...user,username:'bad'},403);
 await json(admin,'/api/users','POST',{...created,canAdd:false,canEdit:false});
 await json(cashier,'/api/entries','POST',{...entry,party:'ممنوع'},403);
 assert.equal((await json(cashier,'/api/project/access')).role,'viewer');
 await json(admin,'/api/users','POST',{...created,active:false});assert.equal((await request(cashier,'/api/entries')).status,401);
 await json(admin,'/api/users','POST',{...created,active:true,canAdd:true,canEdit:true,password:'New-Account-Test!'});
 assert.equal((await request('','/api/project/access','POST',{action:'login',username:'cashier',password:user.password})).status,401);
 const newCookie=await login('cashier','New-Account-Test!');assert.equal((await request(newCookie,'/api/entries')).status,200);
 await json(admin,'/api/users','POST',{id:'project-admin',username:'test-admin',name:'معاذ',canAdd:false,canEdit:false,active:false},400);
 const events=await json(admin,'/api/audit');assert.ok(events.items.some(e=>e.actorName==='المالك'));assert.ok(events.items.some(e=>e.action==='user_update'));
 const before=await json(admin,'/api/entries');await json(admin,'/api/entries/review','POST',{id:spoofed.id,version:spoofed.version,reviewed:true,confirmed:true});const after=await json(admin,'/api/entries');assert.equal(before.reduce((n,e)=>n+e.amount,0),after.reduce((n,e)=>n+e.amount,0));assert.equal(before.length,after.length);
 assert.ok(after.every(e=>e.attachments.length===0));assert.equal((await request(admin,'/api/attachments')).status,410);
 const backup=await json(admin,'/api/backup?format=json');assert.equal(backup.counts.attachments,0);assert.equal(backup.entries.length,after.length);
 // Undo only deletes the selected, version-matching new entry and leaves an audit trail.
 const undo=await json(admin,'/api/entries','POST',{...entry,party:'تراجع اختبار'});await json(admin,'/api/entries','DELETE',{id:undo.id,version:undo.version});assert.ok(!(await json(admin,'/api/entries')).some(e=>e.id===undo.id));assert.ok((await json(admin,'/api/audit?entryId='+undo.id)).items.some(e=>e.action==='delete'));
 const funding=await json(admin,'/api/entries','POST',{...entry,type:'income',category:'تمويل المشروع',party:'تمويل اختبار التزامن',description:'تمويل محدد',amount:10000});
 const competing=await Promise.all(['أ','ب'].map(p=>request(admin,'/api/entries','POST',{...entry,party:'اختبار رصيد '+p,amount:6000,paymentAllocations:[{paymentId:funding.id,amount:6000}]})));
 assert.deepEqual(competing.map(r=>r.status).sort(),[200,409],'atomic funding prevents concurrent overdraft');
 await json(owner,'/api/project/access','POST',{action:'lock'});assert.ok((await json(admin,'/api/audit')).items.some(e=>e.action==='logout'));
 const financeBefore=await json(admin,'/api/entries');
 await json(await login('test-owner','Owner-Test-Only!'),'/api/users','DELETE',{id:created.id,confirm:true},403);
 await json(newCookie,'/api/users','DELETE',{id:created.id,confirm:true},403);
 await json(admin,'/api/users','DELETE',{id:'project-admin',confirm:true},403);
 await json(admin,'/api/users','DELETE',{id:created.id},400);
 await json(admin,'/api/users','DELETE',{id:created.id,confirm:true});
 assert.equal((await request(newCookie,'/api/entries')).status,401);
 assert.equal((await request('','/api/project/access','POST',{action:'login',username:'cashier',password:'New-Account-Test!'})).status,401);
 assert.ok(!(await json(admin,'/api/users')).items.some(u=>u.id===created.id));
 await json(admin,'/api/users','POST',{...created,active:true},409);
 assert.deepEqual(await json(admin,'/api/entries'),financeBefore);
 assert.ok((await json(admin,'/api/entries')).some(e=>e.id===byCashier.id&&e.createdBy===user.name));
 await json(admin,'/api/users','DELETE',{id:'legacy-owner',confirm:true});
 assert.equal((await request('','/api/project/access','POST',{action:'login',username:'test-owner',password:'Owner-Test-Only!'})).status,401);
 assert.ok(!(await json(admin,'/api/users')).items.some(u=>u.id==='legacy-owner'));
 assert.ok((await json(admin,'/api/audit?entryId=user:'+created.id)).items.some(e=>e.action==='user_delete'));
 console.log('PASS: account deletion, session revocation, retained attribution and finances, legacy fallback blocked.');
 console.log('PASS: independent logins, owner edit, permission enforcement and revocation, attribution, auto-review, review balance invariance, stale edits, duplicate warnings/override/concurrent save, audit, undo, no images, data backup.');
}finally{await mf.dispose()}
