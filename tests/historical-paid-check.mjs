import {pbkdf2Sync} from 'node:crypto';
import {createRequire} from 'node:module';
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),wranglerRequire=createRequire(require.resolve('wrangler/package.json'));
const {Miniflare}=wranglerRequire('miniflare');
const mf=new Miniflare({modules:readdirSync('dist/server',{recursive:true}).filter(f=>f.endsWith('.js')).sort((a,b)=>a==='index.js'?-1:b==='index.js'?1:a.localeCompare(b)).map(f=>({type:'ESModule',path:resolve('dist/server',f)})),modulesRoot:resolve('dist/server'),compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],bindings:{PROJECT_ADMIN_EMAIL:'admin@example.test',PROJECT_ADMIN_USERNAME:'test-admin',PROJECT_ADMIN_LOGIN_SALT:'test-admin-salt',PROJECT_ADMIN_LOGIN_HASH:pbkdf2Sync('Admin-User-Test!','test-admin-salt',100000,32,'sha256').toString('hex'),PROJECT_VIEWER_USERNAME:'test-viewer',PROJECT_VIEWER_PASSWORD_SALT:'test-viewer-salt',PROJECT_VIEWER_PASSWORD_HASH:pbkdf2Sync('Viewer-Test-Only!','test-viewer-salt',100000,32,'sha256').toString('hex')},r2Buckets:['BUCKET'],d1Databases:['DB'],d1Persist:process.env.BUNYAN_TEST_DB||false,cachePersist:false,kvPersist:false});
let cookie='';
const origin='https://project-tests.local';
async function request(path,method='GET',body,authenticated=true,identity='admin'){
 return mf.dispatchFetch(origin+path,{method,headers:{Origin:origin,...(identity?{'oai-authenticated-user-id':identity+'-test-user','oai-authenticated-user-email':identity+'@example.test'}:{}),...(body?{'Content-Type':'application/json'}:{}),...(authenticated&&cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});
}
try{
 const db=await mf.getD1Database('DB');
 for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())for(const statement of readFileSync('drizzle/'+file,'utf8').split('--> statement-breakpoint').filter(s=>s.trim()))await db.prepare(statement).run();
 let r=await request('/api/project/access','POST',{action:'setup',newPassword:'Local-History-Only!'});cookie=r.headers.get('Set-Cookie').split(';')[0];
 const method='مدفوع سابقًا قبل الرصيد الافتتاحي';
 const entry={type:'expense',date:'2026-09-20',time:null,amount:500000,category:'أعمال السباكة — مصنعيات',party:'محمد حسن',description:'مصنعيات قديمة — تاريخ تقديري',method,ref:'ورق قديم 2026 — س03 — م2 س14'};
 assert.equal((await request('/api/entries','POST',entry)).status,400,'requires a recorded opening balance');
 r=await request('/api/entries','POST',{...entry,type:'opening',method:'نقدي',category:'تمويل المشروع',date:'2026-10-30',amount:602000});assert.equal(r.status,200);const opening=await r.json();
 assert.equal((await request('/api/entries','POST',{...entry,date:'2026-10-30'})).status,400,'history must precede opening');
 assert.equal((await request('/api/entries','POST',{...entry,type:'due'})).status,400,'cannot mark an unpaid due as historical paid');
 assert.equal((await request('/api/entries','POST',{...entry,paymentId:opening.id})).status,400,'history cannot consume a current receipt');
 r=await request('/api/entries','POST',entry);assert.equal(r.status,200);const one=await r.json();
 r=await request('/api/entries','POST',entry);assert.equal(r.status,409,'similar historical payment requires explicit confirmation');
 r=await request('/api/entries','POST',{...entry,allowDuplicate:true,duplicateIds:[one.id]});assert.equal(r.status,200);const two=await r.json();assert.notEqual(one.id,two.id,'same amount and party can be two real payments');
 const rows=await (await request('/api/entries')).json();assert.equal(rows.length,3);assert.ok(rows.filter(e=>e.type==='expense').every(e=>!e.description.includes('تاريخ تقديري')),'old date annotation is omitted from every account view');assert.equal(one.time,null);assert.equal(one.paymentId,null);assert.deepEqual(one.paymentAllocations,[]);
 const {historicalPaidTotal,isCashExpense,paymentExpenses}=await import('../lib/accounts.ts');
 const {buildWorkItemSummary}=await import('../lib/work-item-summary.ts');
 const {weeklySummary}=await import('../lib/project-planning.ts');
 assert.equal(historicalPaidTotal(rows),1000000);assert.equal(rows.filter(isCashExpense).length,0);assert.equal(paymentExpenses(rows,opening.id).length,0);
 assert.equal(buildWorkItemSummary(rows,[])[0].labor,1000000);
 assert.equal(weeklySummary(rows,'2026-08-18','2026-11-05').closing,602000,'cost increases but current cash is unchanged');
 assert.equal(weeklySummary(rows,'2026-10-30','2026-11-05').opening,0,'old costs do not make the cash opening negative');
 r=await request('/api/backup?format=json');const backup=await r.json();assert.equal(backup.entries.filter(e=>e.method===method).length,2,'backup keeps old paid classification');
 assert.ok(backup.entries.filter(e=>e.type==='expense').every(e=>e.description.includes('تاريخ تقديري')),'original date provenance stays in the private backup');
 const {visibleEntry}=await import('../lib/entry-presentation.ts');
 const raw={...one,attachments:[{id:'scan',entryId:one.id,name:'07-1000161536.jpg',mime:'image/jpeg',size:1},{id:'invoice',entryId:one.id,name:'invoice.jpg',mime:'image/jpeg',size:1}]};
 const editedReference=visibleEntry({...raw,ref:''});assert.equal(editedReference.attachments.length,1,'editing the document reference cannot restore notebook photos');assert.ok(!editedReference.description.includes('تاريخ تقديري'));
 const visible=visibleEntry(raw);assert.equal(visible.attachments.length,1);assert.equal(visible.attachments[0].id,'invoice');assert.equal(raw.attachments.length,2);assert.equal(raw.description,one.description);assert.equal(visible.amount,raw.amount);assert.equal(visible.date,raw.date);assert.equal(visibleEntry({...raw,method:'نقدي'}).attachments.length,2,'ordinary invoices are unchanged');
 const outsideMethod='مدفوع خارج رصيد المشروع';
 const outside={...entry,method:outsideMethod,date:'2026-11-05',description:'مصروف مدفوع من خارج الرصيد',ref:''};
 assert.equal((await request('/api/entries','POST',{...outside,type:'due'})).status,400);
 assert.equal((await request('/api/entries','POST',{...outside,paymentId:opening.id})).status,400);
 r=await request('/api/entries','POST',outside);assert.equal(r.status,200,'outside-paid supports current dates');const outsideSaved=await r.json();
 let updated=await (await request('/api/entries')).json();
 assert.equal(historicalPaidTotal(updated),1500000);assert.equal(weeklySummary(updated,'2026-08-18','2026-11-05').closing,602000);
 assert.equal(buildWorkItemSummary(updated,[])[0].labor,1500000);assert.equal(paymentExpenses(updated,opening.id).length,0);
 assert.ok(updated.every(e=>!e.ref.startsWith('ورق قديم')),'internal notebook references are omitted from both account views');
 assert.equal(visibleEntry({...raw,ref:'INV-123'}).ref,'INV-123','actual invoice numbers stay visible');
 r=await request('/api/entries','POST',{...outsideSaved,method:'نقدي',paymentAllocations:[{paymentId:opening.id,amount:outside.amount}]});assert.equal(r.status,200);const cashSaved=await r.json();
 updated=await (await request('/api/entries')).json();assert.equal(weeklySummary(updated,'2026-08-18','2026-11-05').closing,102000,'changing to cash deducts once');
 r=await request('/api/entries','POST',{...cashSaved,method:outsideMethod,paymentId:null,paymentAllocations:[]});assert.equal(r.status,200);
 updated=await (await request('/api/entries')).json();assert.equal(weeklySummary(updated,'2026-08-18','2026-11-05').closing,602000,'changing back restores cash balance');
 console.log('PASS: historical-paid entry validation, distinct equal payments, work-item totals, cash reconciliation, payment statements and backup preservation.');
}finally{await mf.dispose()}

