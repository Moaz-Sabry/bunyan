import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,resolve} from 'node:path';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
registerHooks({
 resolve(specifier,context,next){if(specifier.startsWith('.')&&context.parentURL?.startsWith('file:')){const path=resolve(dirname(fileURLToPath(context.parentURL)),specifier);for(const suffix of ['.ts','.tsx'])if(existsSync(path+suffix))return {url:pathToFileURL(path+suffix).href,shortCircuit:true}}return next(specifier,context)},
 load(url,context,next){if(url.startsWith(pathToFileURL(root).href)&&/\.tsx?$/.test(url)&&!url.includes('/node_modules/'))return {format:'module',source:ts.transpileModule(readFileSync(fileURLToPath(url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true};return next(url,context)},
});
const {entryWhatsAppMessage,entryWhatsAppUrl}=await import('../lib/whatsapp-share.ts');
const {default:Link}=await import('../components/EntryWhatsAppLink.tsx');
const base={id:'cash',type:'expense',amount:50000,date:'2026-11-30',category:'أعمال البناء',description:'شراء طوب',party:'مورد تجريبي',method:'نقدي',ref:'',version:1};
const rows=[{...base,id:'opening',type:'opening',amount:100000},{...base,id:'income',type:'income',amount:50000000},base,{...base,id:'outside',method:'مدفوع خارج رصيد المشروع',amount:900000},{...base,id:'old',method:'مدفوع سابقًا قبل الرصيد الافتتاحي',amount:400000},{...base,id:'due',type:'due',amount:700000},{...base,id:'deleted',type:'income',amount:800000,deletedAt:'2026-11-30'}];
const message=entryWhatsAppMessage(base,rows);
assert.equal(message,'تم خصم مبلغ 500 جنيه.\nالبيان: شراء طوب\nالرصيد الحالي: 500,500 جنيه.\nشكرًا لاستخدامكم بُنيان.');
assert.match(entryWhatsAppMessage(rows[1],rows),/^تم إضافة مبلغ 500,000 جنيه\./);
assert.match(entryWhatsAppMessage(rows[0],rows),/^تم تسجيل رصيد افتتاحي بمبلغ/);
for(const row of [rows[3],rows[4]]){const text=entryWhatsAppMessage(row,rows);assert.ok(!text.includes('تم خصم'));assert.ok(text.includes('الرصيد الحالي: 500,500 جنيه.'))}
assert.match(entryWhatsAppMessage(rows[4],rows),/^تم تسجيل مصروف سابق/);
assert.equal(entryWhatsAppMessage(rows[5],rows),null,'Unpaid dues cannot be shared as paid movements');
assert.equal(entryWhatsAppMessage(rows[6],rows),null,'Deleted operations cannot be shared');
assert.equal(entryWhatsAppMessage({...base,id:'missing'},rows),null);
assert.equal(entryWhatsAppMessage({...base,version:2},rows),null,'Do not share an outdated snapshot immediately after saving');
const updated=rows.map(row=>row.id===base.id?{...row,amount:60000,version:2}:row);
assert.match(entryWhatsAppMessage(base,updated),/^تم خصم مبلغ 600 جنيه\./,'Use the latest stored operation');
const long={...base,description:'شراء 🧱 مواد\n\t '+ 'بناء '.repeat(30)};
const longMessage=entryWhatsAppMessage(long,[long]);
assert.equal(longMessage.split('\n').length,4);assert.ok(Array.from(longMessage.split('\n')[1].slice('البيان: '.length)).length<=36);
const special={...base,description:'طوب & أسمنت ? # ١٢'};
const url=new URL(entryWhatsAppUrl(special,[special]));
assert.equal(url.origin,'https://wa.me');assert.equal(url.pathname,'/');assert.equal(url.searchParams.size,1);assert.equal(url.searchParams.get('text'),entryWhatsAppMessage(special,[special]));
const html=renderToStaticMarkup(React.createElement(Link,{entry:base,data:rows}));
assert.match(html,/إرسال واتساب/);assert.match(html,/target="_blank"/);assert.match(html,/rel="noopener noreferrer"/);
assert.equal(renderToStaticMarkup(React.createElement(Link,{entry:rows[5],data:rows})),'');
console.log('PASS: WhatsApp amounts, complete cash balance, non-cash wording, short Arabic messages, stale/deleted guards and encoded manual links.');
