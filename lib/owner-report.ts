import {matchesLedgerEntry} from './ledger-filter';
import {type Entry,compareLedgerNewest,compareStatementOldest} from './accounts';
export type OwnerSection='home'|'reports'|'payments'|'expenses'|'items'|'activity'|'documents'|'audit'|'weekly';
export function ownerReportRows(data:Entry[],section:OwnerSection,filters:{search?:string,type?:string,from?:string,to?:string,category?:string,kind?:string,party?:string}={}){
 const {search='',type='',from='',to=''}=filters;
 return data.filter(e=>(section!=='payments'||['income','opening'].includes(e.type))&&(section!=='expenses'||e.type==='expense')&&(section!=='documents'||!!e.attachments?.length)&&(!type||e.type===type||type==='income'&&e.type==='opening')&&matchesLedgerEntry(e,filters)).sort(section==='home'?compareLedgerNewest:compareStatementOldest);
}
