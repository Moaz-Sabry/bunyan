import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {runInNewContext} from 'node:vm';
const handlers={},shown=[],closed=[],opened=[],messages=[];let checks=0,focused=0,clients=[],responseCode=200,current;
const same=(label,a,b)=>{assert.deepEqual(a,b,label);checks++};
const self={location:{origin:'https://bunyan-pi-gilt.vercel.app'},skipWaiting(){},clients:{claim(){},matchAll:async()=>clients,openWindow:async url=>opened.push(url)},registration:{getNotifications:async({tag})=>shown.filter(n=>n.tag===tag).map(n=>({data:n.data,close:()=>closed.push(tag)})),showNotification:async(title,options)=>{const previous=shown.findIndex(n=>n.tag===options.tag);if(previous>=0)shown.splice(previous,1);shown.push({title,...options})}}};
self.addEventListener=(event,handler)=>{handlers[event]=handler};
runInNewContext(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),{self,URL,fetch:async()=>({status:responseCode,ok:responseCode===200,json:async()=>({items:current?[current]:[]})}),encodeURIComponent});
async function push(payload){let pending;handlers.push({data:{json:()=>payload},waitUntil:p=>pending=p});await pending}
const base={id:'entry:sample',entryId:'sample',title:'مصروف',body:'مصروف تجريبي',version:1,url:'/client?notification=sample',deleted:false};
current={...base,version:2,body:'القيمة المعدلة'};await push(base);same('Uses latest server revision',shown[0].body,current.body);same('Requires one stable OS tag',shown[0].tag,'bunyan-entry:sample');same('Edit does not buzz again',shown[0].renotify,false);
current={...base,version:3,body:'تعديل آخر'};await push({...base,version:2});same('Edits replace same notification',shown.length,1);same('Old payload cannot replace current revision',shown[0].data.version,3);
current={...base,version:4,read:true};await push(base);same('Read notification closes instead of resurfacing',closed.includes('bunyan-entry:sample'),true);current={...base,version:4,dismissed:true};await push(base);same('Dismissed notification stays hidden',shown.length,1);
current={...base,version:4,deleted:true};await push({...base,deleted:true});same('Deletion closes old tagged notification',closed.includes('bunyan-entry:sample'),true);
responseCode=401;await push({...base,id:'entry:unauthorized'});same('Revoked session does not show private push',shown.length,1);responseCode=200;
current={...base,id:'entry:foreign',version:1};await push({...base,id:'entry:foreign',url:'https://other.example/'});same('Foreign click URL replaced with app URL',shown.at(-1).data.url,'https://bunyan-pi-gilt.vercel.app/client');
let pending;handlers.notificationclick({notification:{data:{url:'/client?notification=sample',entryId:'sample'},close(){}},waitUntil:p=>pending=p});await pending;same('Closed app opens matching report link',opened[0],'https://bunyan-pi-gilt.vercel.app/client?notification=sample');
clients=[{url:'https://bunyan-pi-gilt.vercel.app/client',focus:async()=>{focused++},postMessage:m=>messages.push(m)}];handlers.notificationclick({notification:{data:{url:'/client?notification=sample',entryId:'sample'},close(){}},waitUntil:p=>pending=p});await pending;same('Open app is focused',focused,1);same('Open app receives detail navigation',messages.at(-1).entryId,'sample');same('Open app does not create duplicate window',opened.length,1);
console.log('PASS: '+checks+' service worker replacement, navigation and privacy checks.');
