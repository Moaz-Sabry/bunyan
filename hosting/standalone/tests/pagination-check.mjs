import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,resolve} from 'node:path';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');let selected;
globalThis.__pagingState=initial=>{selected??=initial;return [selected,value=>{selected=value}]};
registerHooks({
 resolve(specifier,context,next){
  if(specifier==='react'&&context.parentURL?.endsWith('/use-pagination.ts'))return {url:'data:text/javascript,export const useState=initial=>globalThis.__pagingState(initial);',shortCircuit:true};
  if(specifier==='./ProjectGate'&&context.parentURL?.endsWith('/OwnerWorkItems.tsx'))return {url:"data:text/javascript,export const useProjectIdentity=()=>({role:'admin'});",shortCircuit:true};
  if(specifier.startsWith('.')&&context.parentURL?.startsWith('file:')){const base=resolve(dirname(fileURLToPath(context.parentURL)),specifier);for(const suffix of ['.ts','.tsx'])if(existsSync(base+suffix))return {url:pathToFileURL(base+suffix).href,shortCircuit:true}}return next(specifier,context);
 },
 load(url,context,next){if(url.startsWith(pathToFileURL(root).href)&&/\.tsx?$/.test(url)&&!url.includes('/node_modules/'))return {format:'module',source:ts.transpileModule(readFileSync(fileURLToPath(url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true};return next(url,context)},
});
const {usePagination,pageNumbers}=await import('../lib/use-pagination.ts');
const {default:Pagination}=await import('../components/Pagination.tsx');
const items=Array.from({length:31},(_,i)=>i+1);let state=usePagination(items,15,'all');
assert.equal(state.count,3);assert.deepEqual(state.items,items.slice(0,15));
state.setPage(2);state=usePagination(items,15,'all');assert.deepEqual(state.items,items.slice(15,30));assert.equal(state.from,16);assert.equal(state.to,30);
state.setPage(3);state=usePagination(items,15,'all');assert.deepEqual(state.items,[31]);
const last=renderToStaticMarkup(React.createElement(Pagination,{state}));assert.match(last,/aria-current="page">3/);assert.match(last,/aria-label="الصفحة التالية" disabled/);
state=usePagination(items,15,'filtered');assert.equal(state.page,1,'New filters reset the page');
state.setPage(3);state=usePagination(items.slice(0,12),15,'filtered');assert.equal(state.page,1,'Deleting/filtering entries cannot leave an empty invalid page');
assert.equal(renderToStaticMarkup(React.createElement(Pagination,{state})),'','Single-page lists do not need navigation');
assert.deepEqual(pageNumbers(5,10),[1,'gap',3,4,5,6,7,'gap',10]);
selected=undefined;state=usePagination(items,10,'item');assert.equal(state.items.length,10);assert.equal(state.count,4);state.setPage(2);assert.deepEqual(usePagination(items,10,'item').items,items.slice(10,20));
const {default:WorkItems}=await import('../components/OwnerWorkItems.tsx');
const entries=items.map(id=>({id:String(id),type:'expense',date:'2026-11-29',amount:1000,category:'أعمال البناء — مشتريات',party:'جهة اختبار',description:'عملية '+id,method:'نقدي',ref:''}));
const html=renderToStaticMarkup(React.createElement(WorkItems,{rows:entries,names:['أعمال البناء'],onChanged(){}}));
assert.equal((html.match(/<tr>/g)||[]).length,11,'A work-item card renders a header and ten operations');
assert.ok(html.includes('310'),'Work-item total includes all thirty-one entries');
assert.match(html,/class="work-item-statement"/);assert.match(html,/كشف حساب البند/);
const edit=html.match(/class="text-button work-edit"[^>]*>(.*?)<\/button>/s)?.[1]||'';assert.ok(edit.includes('<svg')&&!edit.includes('تعديل'),'Editing is an icon-only pencil');
assert.match(html,/aria-label="تعديل بند أعمال البناء"/,'Pencil remains accessible');
console.log('PASS: numbered 15-row ledgers, 10-row items, filter resets, complete totals and separate edit/statement controls.');
delete globalThis.__pagingState;
