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
 const db=await mf.getD1Database('DB');for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())for(const statement of readFileSync('drizzle/'+file,'utf8').split('--> statement-breakpoint').filter(s=>s.trim()))await db.prepare(statement).run();
 let r=await request('/api/project/access','POST',{action:'setup',newPassword:'Migration-Test-Only!'});cookie=r.headers.get('Set-Cookie').split(';')[0];
 await db.prepare("INSERT INTO entries(id,type,date,amount,category,party,description,method,ref) VALUES('p','income','2026-11-14',10000,'تمويل المشروع','جهة','اختبار','نقدي','')").run();await db.prepare("INSERT INTO attachments(id,entry_id,object_key,name,mime,size) VALUES('a','p','test/object','test.png','image/png',3)").run();const bucket=await mf.getR2Bucket('BUCKET');await bucket.put('test/object',new Uint8Array([1,2,3]));
 assert.equal((await request('/api/migration/files/a','GET',undefined,false,'')).status,401);r=await request('/api/migration/files/a');assert.equal(r.status,200);assert.deepEqual([...new Uint8Array(await r.arrayBuffer())],[1,2,3]);
 assert.equal((await request('/api/migration/freeze','POST',{frozen:true})).status,200);assert.equal((await request('/api/entries')).status,200);assert.equal((await request('/api/entries','POST',{})).status,503);assert.equal((await request('/api/migration/freeze','POST',{frozen:false})).status,200);assert.notEqual((await request('/api/entries','POST',{})).status,503);console.log('PASS: authenticated original file export and reversible source write freeze.');
}finally{await mf.dispose()}
