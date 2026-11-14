import {pbkdf2Sync} from 'node:crypto';
import {createRequire} from 'node:module';
import {readdirSync,readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),wranglerRequire=createRequire(require.resolve('wrangler/package.json'));
const {Miniflare}=wranglerRequire('miniflare');
const hash=(p,s)=>pbkdf2Sync(p,s,100000,32,'sha256').toString('hex');
const mf=new Miniflare({modules:readdirSync('dist/server',{recursive:true}).filter(f=>f.endsWith('.js')).sort((a,b)=>a==='index.js'?-1:b==='index.js'?1:a.localeCompare(b)).map(f=>({type:'ESModule',path:resolve('dist/server',f)})),modulesRoot:resolve('dist/server'),compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],bindings:{PROJECT_ADMIN_EMAIL:'admin@example.test',PROJECT_ADMIN_USERNAME:'test-admin',PROJECT_ADMIN_LOGIN_SALT:'admin-test-salt',PROJECT_ADMIN_LOGIN_HASH:hash('Admin-User-Test!','admin-test-salt'),PROJECT_VIEWER_USERNAME:'test-owner',PROJECT_VIEWER_PASSWORD_SALT:'owner-test-salt',PROJECT_VIEWER_PASSWORD_HASH:hash('Owner-Test-Only!','owner-test-salt')},r2Buckets:['BUCKET'],d1Databases:['DB'],d1Persist:process.env.BUNYAN_TEST_DB||false,cachePersist:false,kvPersist:false});
const origin='http://round2-tests.local';
const ua='Mozilla/5.0 (Linux; Android 14; Test Phone) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36';
async function request(cookie,path,method='GET',body,headers={}){return mf.dispatchFetch(origin+path,{method,headers:{Origin:origin,'User-Agent':ua,'sec-ch-ua-model':'"Test Phone"',...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})})}
async function json(cookie,path,method='GET',body,status=200){const r=await request(cookie,path,method,body),v=await r.json();assert.equal(r.status,status,JSON.stringify(v));return v}
async function login(username,password){const r=await request('','/api/project/access','POST',{action:'login',username,password});assert.equal(r.status,200);return r.headers.get('Set-Cookie').split(';')[0]}
try{
 const db=await mf.getD1Database('DB');for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())for(const statement of readFileSync('drizzle/'+file,'utf8').split('--> statement-breakpoint').filter(s=>s.trim()))await db.prepare(statement).run();
 const admin=await login('test-admin','Admin-User-Test!'),owner=await login('test-owner','Owner-Test-Only!');
 assert.equal((await request('','/api/catalog')).status,401);
 assert.equal((await request(admin,'/api/catalog','POST',{kind:'party',name:'طلب خارجي'},{Origin:'https://other.test'})).status,403);
 assert.equal((await request(admin,'/api/catalog','DELETE',{id:'category:أعمال الكهرباء',confirm:true},{Origin:'https://other.test'})).status,403);
 await json(owner,'/api/catalog','POST',{kind:'party',name:'غير مسموح'},403);
 const before=await json(admin,'/api/entries');
 for(const item of [{kind:'party',name:'مقاول تجريبي'},{kind:'category',name:'بند تجريبي'},{kind:'material',name:'أسمنت تجريبي'}])await json(admin,'/api/catalog','POST',item);
 assert.deepEqual(await json(admin,'/api/entries'),before,'directory additions never create ledger entries');
 const catalog=await json(owner,'/api/catalog');assert.ok(catalog.items.some(e=>e.kind==='material'&&e.name==='أسمنت تجريبي'));
 const base={type:'income',date:'2026-11-10',time:'09:00',category:'تمويل المشروع',amount:1000000,party:'مصدر تجريبي',description:'دفعة اختبار',method:'نقدي',ref:''};
 const funding=await json(admin,'/api/entries','POST',base);
 const expense=await json(admin,'/api/entries','POST',{...base,type:'expense',party:'مقاول تجريبي',description:'مصروف تجريبي',category:'بند تجريبي — مشتريات',amount:100000,paymentAllocations:[{paymentId:funding.id,amount:100000}]});
 const financialBefore=await json(admin,'/api/entries');
 await json(admin,'/api/catalog','DELETE',{id:'category:بند تجريبي'},400);
 await json(owner,'/api/catalog','DELETE',{id:'category:بند تجريبي',confirm:true},403);
 await json(admin,'/api/catalog','DELETE',{id:'category:بند تجريبي',confirm:true});
 await json(admin,'/api/catalog','DELETE',{id:'party:مقاول تجريبي',confirm:true});
 assert.deepEqual(await json(admin,'/api/entries'),financialBefore,'linked directory removal preserves complete financial records');
 assert.ok((await json(admin,'/api/categories')).some(e=>e.name==='بند تجريبي'&&e.deletedAt));
 await json(admin,'/api/entries','POST',{...expense,id:undefined,party:'مقاول تجريبي',description:'جديد ممنوع'},409);
 const retained=await json(admin,'/api/entries','POST',{...expense,description:'تصحيح سجل سابق'});assert.equal(retained.id,expense.id);
 for(const item of [{kind:'category',name:'بند تجريبي'},{kind:'party',name:'مقاول تجريبي'}])await json(admin,'/api/catalog','POST',item);
 await json(admin,'/api/catalog','DELETE',{id:'material:أسمنت تجريبي',confirm:true});
 await json(admin,'/api/catalog','POST',{kind:'material',name:'أسمنت تجريبي'});
 await json(admin,'/api/catalog','DELETE',{id:'category:أعمال الكهرباء',confirm:true});
 assert.ok((await json(admin,'/api/categories')).some(e=>e.name==='أعمال الكهرباء'&&e.deletedAt));
 await json(admin,'/api/catalog','POST',{kind:'category',name:'أعمال الكهرباء'});
 const budget=await json(admin,'/api/planning','POST',{section:'budget',workItem:'بند تجريبي',labor:200000,materials:100000});
 await json(owner,'/api/planning','DELETE',{section:'budget',id:budget.workItem,version:budget.version,confirm:true},403);
 await json(admin,'/api/planning','DELETE',{section:'budget',id:budget.workItem,version:999,confirm:true},409);
 await json(admin,'/api/planning','DELETE',{section:'budget',id:budget.workItem,version:budget.version,confirm:true});
 const agreement=await json(admin,'/api/planning','POST',{section:'agreement',party:'مقاول تجريبي',workItem:'بند تجريبي',kind:'مشتريات',agreed:100000,notes:''});
 await json(admin,'/api/entries','POST',{...retained,agreementId:agreement.id});
 await json(admin,'/api/planning','DELETE',{section:'agreement',id:agreement.id,version:agreement.version,confirm:true},409);
 const empty=await json(admin,'/api/planning','POST',{section:'agreement',party:'مقاول بلا حركات',workItem:'أعمال الكهرباء',kind:'مصنعيات',agreed:200000,notes:''});
 await json(admin,'/api/planning','DELETE',{section:'agreement',id:empty.id,version:empty.version,confirm:true});
 await json(admin,'/api/entries','DELETE',{id:funding.id,version:funding.version},409);
 await json(owner,'/api/entries','DELETE',{id:expense.id,version:retained.version},403);
 const audit=await json(admin,'/api/audit');const logins=audit.items.filter(e=>e.action==='login');
 for(const id of ['project-admin','legacy-owner']){const e=logins.find(e=>e.actorId===id);assert.ok(e);assert.equal(e.access.device,'هاتف');assert.equal(e.access.browser,'Chrome');assert.equal(e.access.model,'Test Phone');assert.equal(e.access.method,'كلمة مرور الحساب');}
 assert.ok(audit.items.every(e=>!('before'in e)&&!('after'in e)&&!('beforeJson'in e)&&!('afterJson'in e)),'activity API never sends edit snapshots');
 assert.equal((await request(owner,'/api/audit')).status,403);
 const backup=await json(admin,'/api/backup?format=json');assert.equal(backup.version,4);assert.ok(backup.catalogItems.some(e=>e.kind==='material'));
 assert.ok(!existsSync('components/Statistics.tsx'));assert.doesNotMatch(readFileSync('app/page.tsx','utf8'),/Statistics|analytics|الإحصائيات/);
 const rows=await json(admin,'/api/entries');assert.equal(rows.filter(e=>e.type==='income').reduce((n,e)=>n+e.amount,0)-rows.filter(e=>e.type==='expense').reduce((n,e)=>n+e.amount,0),900000,'catalog, planning and activity changes preserve the exact cash balance');
 console.log('PASS: catalog add/archive/restore, linked financial preservation, default categories, materials, permission/CSRF guards, budget and agreement deletion, linked receipt protection, admin/owner device activity, no diff snapshots, backup, statistics removal and unchanged balance.');
}finally{await mf.dispose()}
