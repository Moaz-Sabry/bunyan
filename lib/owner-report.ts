import {type Entry,compareLedgerNewest} from './accounts';
export type OwnerSection='home'|'reports'|'payments'|'expenses'|'items'|'activity'|'documents'|'audit'|'weekly';
export function ownerReportRows(data:Entry[],section:OwnerSection,filters:{search?:string,type?:string,from?:string,to?:string}={}){
 const {search='',type='',from='',to=''}=filters;
 return data.filter(e=>(section!=='payments'||['income','opening'].includes(e.type))&&(section!=='expenses'||e.type==='expense')&&(section!=='documents'||!!e.attachments?.length)&&(!type||e.type===type||type==='income'&&e.type==='opening')&&(!from||e.date>=from)&&(!to||e.date<=to)&&[e.party,e.description,e.ref,e.category,e.reference||'BN-'+e.id,e.date,String(e.amount/100),e.createdBy||''].join(' ').includes(search)).sort(compareLedgerNewest);
}
