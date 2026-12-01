import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';
const code=stripTypeScriptTypes(readFileSync(new URL('../lib/use-device-presence.ts',import.meta.url),'utf8')).replace(/import\s*\{useEffect\}\s*from\s*'react';/,'const useEffect=globalThis.testEffect;').replaceAll('export function ','function ');
function fixture({hidden=false,supported=true,reject=false}={}){
 let clock=100000,calls=[],effects=[],listeners=new Map(),permissionListeners=new Map(),intervals=new Map(),id=0;
 const eventTarget={addEventListener(type,fn){const set=listeners.get(type)||new Set();set.add(fn);listeners.set(type,set)},removeEventListener(type,fn){listeners.get(type)?.delete(fn)}};
 const permissionTarget={addEventListener(type,fn){permissionListeners.set(type,fn)},removeEventListener(type){permissionListeners.delete(type)}};
 const document={...eventTarget,visibilityState:hidden?'hidden':'visible'};
 const window={...eventTarget,Notification:{},PushManager:{},setInterval(fn){intervals.set(++id,fn);return id},clearInterval(id){intervals.delete(id)}};
 const navigator={serviceWorker:{},permissions:{query:async()=>permissionTarget}};
 if(!supported)delete window.Notification;
 const Notification={permission:'granted'};
 const ctx=vm.createContext({window,document,navigator,Notification,Date:{now:()=>clock},testEffect:fn=>effects.push(fn),fetch:async(url,options)=>{calls.push({url,options});if(reject)throw Error('network');return {ok:true}}});
 vm.runInContext(code+';globalThis.api={reportDeviceStatus,useDevicePresence};',ctx);
 return {api:ctx.api,calls,document,Notification,advance:()=>clock+=61000,effects,emit:type=>{for(const fn of listeners.get(type)||[])fn()},permissionListeners,intervals};
}
let f=fixture();const first=f.api.reportDeviceStatus('owner');assert.equal(f.api.reportDeviceStatus('owner'),first);await first;assert.equal(f.calls.length,1);assert.equal(f.calls[0].url,'/api/devices/current');assert.deepEqual(JSON.parse(f.calls[0].options.body),{permission:'granted'});await f.api.reportDeviceStatus('owner');assert.equal(f.calls.length,1);f.Notification.permission='denied';await f.api.reportDeviceStatus('owner');assert.equal(f.calls.length,2);assert.equal(JSON.parse(f.calls[1].options.body).permission,'denied');await f.api.reportDeviceStatus('another-account');assert.equal(f.calls.length,3);
f.document.visibilityState='hidden';f.advance();await f.api.reportDeviceStatus('owner');assert.equal(f.calls.length,3);f.document.visibilityState='visible';await f.api.reportDeviceStatus('owner');assert.equal(f.calls.length,4);
f=fixture({supported:false});await f.api.reportDeviceStatus('owner');assert.equal(JSON.parse(f.calls[0].options.body).permission,'unsupported');
f=fixture({reject:true});await f.api.reportDeviceStatus('owner');await f.api.reportDeviceStatus('owner');assert.equal(f.calls.length,2,'A failed telemetry request must not prevent retry or throw into the application');
f=fixture();f.api.useDevicePresence('owner');const cleanup=f.effects[0]();await f.api.reportDeviceStatus('owner');assert.equal(f.calls.length,1);assert.equal(f.intervals.size,1);f.advance();f.emit('focus');await f.api.reportDeviceStatus('owner');assert.equal(f.calls.length,2);cleanup();assert.equal(f.intervals.size,0);assert.equal(f.permissionListeners.size,0);f.advance();f.emit('focus');assert.equal(f.calls.length,2,'Unmounted account must not continue reporting');
console.log('PASS: device status body, concurrent deduplication, throttling, permission changes, account changes, hidden pages, unsupported devices, network failure isolation and effect cleanup.');
