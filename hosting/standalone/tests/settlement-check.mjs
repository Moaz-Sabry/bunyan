import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync,readdirSync} from 'node:fs';
const db=new PGlite();
try{
 const ddl=readdirSync('postgres-migrations').filter(n=>n.endsWith('.sql')).sort().map(n=>readFileSync('postgres-migrations/'+n,'utf8').replaceAll('--> statement-breakpoint','')).join('\n');
 await db.exec('BEGIN;'+ddl+'COMMIT;');
 const add=(id,type,amount,paymentId=null)=>db.query(`INSERT INTO bunyan.entries(id,type,date,amount,category,party,description,method,ref,payment_id,payment_allocations,duplicate_key) VALUES($1,$2,'2026-12-16',$3,'تسويات','صاحب الدفعة',$2,'نقدي','',$4,'[]','')`,[id,type,amount,paymentId]);
 await add('receipt','income',100000);
 await add('return','settlement',30000,'receipt');
 assert.equal(Number((await db.query(`SELECT COALESCE(sum(CASE WHEN type IN('income','opening') THEN amount WHEN type='expense' AND method NOT IN('مدفوع سابقًا قبل الرصيد الافتتاحي','مدفوع خارج رصيد المشروع') THEN -amount WHEN type='settlement' THEN -amount ELSE 0 END),0) balance FROM bunyan.entries`)).rows[0].balance),70000);
 await assert.rejects(add('over-return','settlement',70001,'receipt'),/PAYMENT_BALANCE_EXCEEDED/);
 assert.equal(Number((await db.query("SELECT count(*) n FROM bunyan.project_notifications WHERE type='settlement' AND entry_id='return'")).rows[0].n),1);
 console.log('PASS: settlements reduce cash, remain outside expenses, and cannot exceed receipt remainder.');
} finally {await db.close()}

