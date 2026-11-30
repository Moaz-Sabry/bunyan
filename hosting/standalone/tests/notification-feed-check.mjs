import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const hooks={cleanup:null,snapshot:null};globalThis.__notificationFeedHooks=hooks;
registerHooks({
 resolve(specifier,context,next){if(specifier==='react'&&context.parentURL?.endsWith('/use-notification-feed.ts'))return {url:'data:text/javascript,export const useCallback=fn=>fn;export const useSyncExternalStore=(subscribe,snapshot)=>{globalThis.__notificationFeedHooks.cleanup=subscribe(()=>{});globalThis.__notificationFeedHooks.snapshot=snapshot;return snapshot()};',shortCircuit:true};return next(specifier,context)},
 load(url,context,next){if(url.endsWith('/use-notification-feed.ts'))return {format:'module',source:ts.transpileModule(readFileSync(new URL(url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText,shortCircuit:true};return next(url,context)},
});
const previous={window:globalThis.window,document:globalThis.document,fetch:globalThis.fetch,setInterval:globalThis.setInterval,clearInterval:globalThis.clearInterval};
globalThis.window=new EventTarget();globalThis.document=Object.assign(new EventTarget(),{visibilityState:'visible'});
let calls=0,hold=false,release;const intervals=[];
globalThis.setInterval=(fn,ms)=>{intervals.push({fn,ms});return intervals.length};globalThis.clearInterval=()=>{};
globalThis.fetch=async()=>{calls++;if(hold)await new Promise(resolve=>{release=resolve});return {ok:true,json:async()=>({items:[{id:'notice-'+calls}],available:true,publicKey:'public-test-key'})}};
try{
 const {useNotificationFeed,refreshNotificationFeed}=await import('../lib/use-notification-feed.ts');
 useNotificationFeed('test-admin');await refreshNotificationFeed('test-admin');assert.equal(calls,1,'Initial feed requests are coalesced');
 window.dispatchEvent(new Event('bunyan-ledger-saved'));await refreshNotificationFeed('test-admin');assert.equal(calls,2,'A successful save refreshes immediately without waiting for the periodic timer');
 hold=true;const pending=refreshNotificationFeed('test-admin');window.dispatchEvent(new Event('bunyan-ledger-saved'));hold=false;release();await pending;await new Promise(setImmediate);
 assert.equal(calls,4,'An event during an older request schedules a fresh post-save snapshot');assert.equal(hooks.snapshot().items[0].id,'notice-4');
 document.visibilityState='hidden';window.dispatchEvent(new Event('bunyan-ledger-saved'));await new Promise(setImmediate);assert.equal(calls,4,'Hidden pages do not poll for foreground updates');
 document.visibilityState='visible';document.dispatchEvent(new Event('visibilitychange'));await refreshNotificationFeed('test-admin');assert.equal(calls,5,'Returning to the app refreshes the account');
 hooks.cleanup();window.dispatchEvent(new Event('bunyan-ledger-saved'));await new Promise(setImmediate);assert.equal(calls,5,'Unmounted accounts no longer refresh');
 console.log('PASS: immediate foreground notifications, in-flight refresh recovery, visibility and listener cleanup.');
}finally{for(const [key,value]of Object.entries(previous))globalThis[key]=value;delete globalThis.__notificationFeedHooks}
