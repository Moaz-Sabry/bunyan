import {getTableColumns,getTableName,type AnyColumn} from 'drizzle-orm';
import {neon} from '@neondatabase/serverless';
import * as schema from '../db/schema';
import {validateTransfer,transferTables} from './migration-validation.mjs';

// The transaction rejects a nonempty destination; it never merges financial histories.
export async function importTransfer(file:any){
 const expected=validateTransfer(file);
 const sql=neon(process.env.DATABASE_URL!);
 const queries=[sql.query("SELECT pg_advisory_xact_lock(84210937)"),sql.query("SELECT set_config('bunyan.importing','yes',true)")];
 const tables=transferTables.map(name=>({name,table:schema[name as keyof typeof schema]}));
 for(const {table} of tables){const name=getTableName(table);queries.push(sql.query(`DO $$ BEGIN IF EXISTS(SELECT 1 FROM bunyan."${name}") THEN RAISE EXCEPTION 'DESTINATION_NOT_EMPTY'; END IF; END $$`));}
 queries.push(sql.query("DO $$ BEGIN IF EXISTS(SELECT 1 FROM bunyan.attachments a LEFT JOIN bunyan.attachment_objects o ON a.object_key=o.object_key WHERE o.object_key IS NULL OR o.size<>a.size) THEN RAISE EXCEPTION 'MISSING_ATTACHMENT_OBJECT'; END IF; END $$"));
 for(const {name,table} of tables){
  const columns:Record<string,AnyColumn>=getTableColumns(table),rows=[...file.tables[name]];
  if(name==='entries')rows.sort((a,b)=>Number(Boolean(a.paymentId))-Number(Boolean(b.paymentId)));
  for(const row of rows){
   const keys=Object.keys(row);if(keys.some(k=>!(k in columns)))throw Error('Unexpected migration column');
   const values=keys.map(k=>{const col=columns[k as keyof typeof columns];const value=row[k];return col.dataType==='json'?JSON.stringify(value):col.dataType==='boolean'?Boolean(value):value});
   queries.push(sql.query(`INSERT INTO bunyan."${getTableName(table)}"(${keys.map(k=>'"'+columns[k as keyof typeof columns].name+'"').join(',')}) VALUES(${keys.map((_,i)=>'$'+(i+1)).join(',')})`,values));
  }
 }
 queries.push(sql.query("UPDATE bunyan.reference_counter SET next_value=(SELECT COALESCE(max(seq),0)+1 FROM bunyan.entry_references) WHERE id=1"));
 queries.push(sql.query("SELECT setval(pg_get_serial_sequence('bunyan.entry_references','seq'),COALESCE(max(seq),1),max(seq) IS NOT NULL) FROM bunyan.entry_references"));
 queries.push(sql.query("DO $$ BEGIN IF EXISTS(SELECT 1 FROM bunyan.attachments a LEFT JOIN bunyan.attachment_objects o ON a.object_key=o.object_key WHERE o.object_key IS NULL OR o.size<>a.size) THEN RAISE EXCEPTION 'MISSING_ATTACHMENT_OBJECT'; END IF; END $$"));
 queries.push(sql.query(`SELECT COALESCE(sum(CASE WHEN type IN('income','opening') THEN amount ELSE 0 END),0) income,COALESCE(sum(CASE WHEN type='expense' THEN amount ELSE 0 END),0) expenses,COALESCE(sum(CASE WHEN type='expense' AND method IN('مدفوع سابقًا قبل الرصيد الافتتاحي','مدفوع خارج رصيد المشروع') THEN amount ELSE 0 END),0) "nonCash",COALESCE(sum(CASE WHEN type='due' THEN amount ELSE 0 END),0) due FROM bunyan.entries WHERE deleted_at IS NULL`));
 for(const {name,table} of tables)queries.push(sql.query(`DO $$ BEGIN IF (SELECT count(*) FROM bunyan."${getTableName(table)}")<>${expected.counts[name]} THEN RAISE EXCEPTION 'COUNT_MISMATCH'; END IF; END $$`));
 queries.push(sql.query(`DO $$ BEGIN IF (SELECT COALESCE(sum(CASE WHEN type IN('income','opening') THEN amount WHEN type='expense' AND method NOT IN('مدفوع سابقًا قبل الرصيد الافتتاحي','مدفوع خارج رصيد المشروع') THEN -amount ELSE 0 END),0) FROM bunyan.entries WHERE deleted_at IS NULL)<>${expected.balance} THEN RAISE EXCEPTION 'BALANCE_MISMATCH'; END IF; END $$`));
 await sql.transaction(queries);
 return expected;
}
