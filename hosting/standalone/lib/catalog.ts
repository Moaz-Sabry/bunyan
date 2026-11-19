import {getDb} from '../db';
import {catalogItems,customItems,entries,contractorAgreements} from '../db/schema';
import {workItems,workOf} from './categories';
import {isNull,count} from 'drizzle-orm';
export type CatalogKind='party'|'category'|'material';
export type CatalogItem={id:string,kind:CatalogKind,name:string,deletedAt:string|null,linked:number};
export const catalogKey=(kind:string,name:string)=>kind+':'+name.trim().replace(/\s+/g,' ');
export async function readCatalog(){
 const db=getDb();const [saved,custom,rows,agreements]=await db.batch([db.select().from(catalogItems),db.select().from(customItems),db.select({party:entries.party,category:entries.category,type:entries.type,linked:count()}).from(entries).where(isNull(entries.deletedAt)).groupBy(entries.party,entries.category,entries.type),db.select({party:contractorAgreements.party,workItem:contractorAgreements.workItem}).from(contractorAgreements)]);
 const names:Record<CatalogKind,Set<string>>={party:new Set([...rows.map(e=>e.party),...agreements.map(e=>e.party)]),category:new Set([...workItems,...custom.map(e=>workOf(e.name)),...rows.filter(e=>['expense','due'].includes(e.type)).map(e=>workOf(e.category))]),material:new Set()};
 for(const e of saved)if(e.kind in names)names[e.kind as CatalogKind].add(e.name);
 const partyLinks=new Map<string,number>(),categoryLinks=new Map<string,number>();
 for(const row of rows){partyLinks.set(row.party,(partyLinks.get(row.party)||0)+row.linked);const work=workOf(row.category);categoryLinks.set(work,(categoryLinks.get(work)||0)+row.linked)}
 for(const agreement of agreements){partyLinks.set(agreement.party,(partyLinks.get(agreement.party)||0)+1);categoryLinks.set(workOf(agreement.workItem),(categoryLinks.get(workOf(agreement.workItem))||0)+1)}
 const records=new Map(saved.map(e=>[e.id,e]));
 return Object.entries(names).flatMap(([kind,values])=>[...values].filter(Boolean).map(name=>{const id=catalogKey(kind,name),record=records.get(id),linked=(kind==='party'?partyLinks:kind==='category'?categoryLinks:null)?.get(name)||0;return {id,kind:kind as CatalogKind,name,deletedAt:record?.deletedAt||null,linked}})).sort((a,b)=>a.name.localeCompare(b.name,'ar'));
}
