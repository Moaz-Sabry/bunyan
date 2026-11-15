import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const source=read('app/page.tsx');
const start=source.indexOf('async function load('),end=source.indexOf('\n async function addCategory',start);
assert(start>=0&&end>start);
const body=source.slice(start,end);
const factory=new Function('fetch','setLoading','setError','setData','setCustomItems','setToast',body+';return load;');
async function run(silent,{ok=true,invalidJson=false}={}){
 const events=[];
 let resolveFetch;
 const fetch=()=>new Promise(resolve=>{if(!resolveFetch)resolveFetch=[];resolveFetch.push(()=>resolve({ok,json:async()=>{if(invalidJson)throw Error('Bad JSON');return ['new data']}}))});
 const setter=name=>value=>events.push([name,value]);
 const load=factory(fetch,...['loading','error','data','items','toast'].map(setter));
 const promise=load(silent);
 assert.equal(events.some(([name])=>name==='loading'),!silent,'Background refresh must keep buttons available');
 for(const done of resolveFetch)done();await promise;
 if(silent)assert(!events.some(([name])=>name==='loading'),'No loading toggle for background refresh');
 else assert.deepEqual(events.filter(([name])=>name==='loading'),[['loading',true],['loading',false]]);
 if(ok&&!invalidJson)assert.deepEqual(events.filter(([name])=>name==='data'||name==='items'),[['data',['new data']],['items',['new data']]]);
 else{assert(!events.some(([name])=>name==='data'||name==='items'),'A failed refresh must retain prior records');if(silent){assert(events.some(([name])=>name==='toast'));assert(!events.some(([name])=>name==='error'),'Background failure must not replace the dashboard with an error');}}
}
await run(false);await run(true);await run(false,{ok:false});await run(true,{ok:false});await run(true,{invalidJson:true});
for(const prefix of ['', 'hosting/standalone/']){
 const layout=read(prefix+'app/layout.tsx'),css=read(prefix+'app/globals.css')+read(prefix+'app/refresh.css')+read(prefix+'app/print.css');
 assert(!layout.includes('capital-tower.webp')&&!layout.includes('Cairo.woff'));
 assert(!css.includes('capital-tower.webp')&&!css.includes('Cairo.woff')&&!css.includes('backdrop-filter'));
 for(const f of ['FinancialStatement','PaymentStatement'])assert(!read(prefix+`components/${f}.tsx`).includes('statement-project-photo'));
 assert(read(prefix+'app/page.tsx').includes('void load(true)'));
}
for(const p of ['app/page.tsx','app/layout.tsx','app/globals.css','app/refresh.css','app/print.css','components/FinancialStatement.tsx','components/PaymentStatement.tsx'])assert.equal(read(p),read('hosting/standalone/'+p),`Source mirror drift: ${p}`);
console.log('PASS: foreground/background loading, failed-refresh data retention, atomic refresh, no photo/font/filter dependencies, production source synchronization.');
