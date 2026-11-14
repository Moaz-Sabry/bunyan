import {pbkdf2Sync} from 'node:crypto';
import {createRequire} from 'node:module';
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),wranglerRequire=createRequire(require.resolve('wrangler/package.json'));
const {Miniflare}=wranglerRequire('miniflare');
const mf=new Miniflare({modules:readdirSync('dist/server',{recursive:true}).filter(f=>f.endsWith('.js')).sort((a,b)=>a==='index.js'?-1:b==='index.js'?1:a.localeCompare(b)).map(f=>({type:'ESModule',path:resolve('dist/server',f)})),modulesRoot:resolve('dist/server'),compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],bindings:{PROJECT_ADMIN_CREDENTIAL_REVISION:'test-reset-one',PROJECT_ADMIN_EMAIL:'admin@example.test',PROJECT_ADMIN_USERNAME:'test-admin',PROJECT_ADMIN_LOGIN_SALT:'test-admin-salt',PROJECT_ADMIN_LOGIN_HASH:pbkdf2Sync('Admin-User-Test!','test-admin-salt',100000,32,'sha256').toString('hex'),PROJECT_VIEWER_USERNAME:'test-viewer',PROJECT_VIEWER_PASSWORD_SALT:'test-viewer-salt',PROJECT_VIEWER_PASSWORD_HASH:pbkdf2Sync('Viewer-Test-Only!','test-viewer-salt',100000,32,'sha256').toString('hex')},r2Buckets:['BUCKET'],d1Databases:['DB'],d1Persist:process.env.BUNYAN_TEST_DB||false,cachePersist:false,kvPersist:false});
let cookie='';
const origin='https://project-tests.local';
async function request(path,method='GET',body,authenticated=true,identity='admin'){
 return mf.dispatchFetch(origin+path,{method,headers:{Origin:origin,...(identity?{'oai-authenticated-user-id':identity+'-test-user','oai-authenticated-user-email':identity+'@example.test'}:{}),...(body?{'Content-Type':'application/json'}:{}),...(authenticated&&cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});
}

try{
 const db=await mf.getD1Database('DB');
 for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())for(const statement of readFileSync('drizzle/'+file,'utf8').split('--> statement-breakpoint').filter(s=>s.trim()))await db.prepare(statement).run();
 await db.prepare('INSERT INTO named_admin_password(id,salt,password_hash) VALUES(1,?,?)').bind('old-salt',pbkdf2Sync('Old-Test-Only!','old-salt',100000,32,'sha256').toString('hex')).run();
 await db.prepare('INSERT INTO project_sessions(token_hash,expires,role) VALUES(?,?,?)').bind('old-session',Date.now()+60000,'admin_user').run();
 let r=await request('/api/project/access','POST',{action:'login',username:'test-admin',password:'wrong'},false,'');assert.equal(r.status,401);
 r=await request('/api/project/access','POST',{action:'login',username:'test-admin',password:'Admin-User-Test!'},false,'');assert.equal(r.status,200);assert.equal((await r.json()).role,'admin');cookie=r.headers.get('set-cookie').split(';')[0];
 assert.equal((await db.prepare("SELECT count(*) n FROM project_sessions WHERE token_hash='old-session'").first()).n,0);
 r=await request('/api/project/access','POST',{action:'change',password:'Admin-User-Test!',newPassword:'Changed-Test-Only!'},true,'');assert.equal(r.status,200);
 r=await request('/api/project/access','POST',{action:'login',username:'test-admin',password:'Admin-User-Test!'},false,'');assert.equal(r.status,401);
 r=await request('/api/project/access','POST',{action:'login',username:'test-admin',password:'Changed-Test-Only!'},false,'');assert.equal(r.status,200);
 assert.equal((await db.prepare('SELECT count(*) n FROM entries').first()).n,0);console.log('PASS: explicit admin recovery, revoked old sessions, subsequent password changes, and no financial changes.');
}finally{await mf.dispose()}
