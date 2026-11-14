import {getDb} from '../db';
import {catalogItems,customItems,entries,contractorAgreements} from '../db/schema';
import {workItems,workOf} from './categories';
import {isNull} from 'drizzle-orm';
export type CatalogKind='party'|'category'|'material';
export type CatalogItem={id:string,kind:CatalogKind,name:string,deletedAt:string|null,linked:number};
export const catalogKey=(kind:string,name:string)=>kind+':'+name.trim().replace(/\s+/g,' ');
export async function readCatalog(){
 const db=getDb();const [saved,custom,rows,agreements]=await db.batch([db.select().from(catalogItems),db.select().from(customItems),db.select().from(entries).where(isNull(entries.deletedAt)),db.select().from(contractorAgreements)]);
 const names:Record<CatalogKind,Set<string>>={party:new Set([...rows.map(e=>e.party),...agreements.map(e=>e.party)]),category:new Set([...workItems,...custom.map(e=>workOf(e.name)),...rows.filter(e=>['expense','due'].includes(e.type)).map(e=>workOf(e.category))]),material:new Set()};
 for(const e of saved)if(e.kind in names)names[e.kind as CatalogKind].add(e.name);
 return Object.entries(names).flatMap(([kind,values])=>[...values].filter(Boolean).map(name=>{const id=catalogKey(kind,name),record=saved.find(e=>e.id===id),linked=kind==='party'?rows.filter(e=>e.party===name).length+agreements.filter(e=>e.party===name).length:kind==='category'?rows.filter(e=>workOf(e.category)===name).length+agreements.filter(e=>workOf(e.workItem)===name).length:0;return {id,kind:kind as CatalogKind,name,deletedAt:record?.deletedAt||null,linked}})).sort((a,b)=>a.name.localeCompare(b.name,'ar'));
}
