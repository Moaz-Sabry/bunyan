import {workOf,kindOf,uniqueWorkItems} from './categories';
import {type Entry,compareLedgerNewest} from './accounts';
export function buildWorkItemSummary(rows:Entry[],names:string[],includeEmpty=false){
 const relevant=rows.filter(e=>e.type==='expense'||e.type==='due');
 const allNames=uniqueWorkItems([...names,...relevant.map(e=>workOf(e.category))]);
 return allNames.map(name=>{
  const entries=relevant.filter(e=>workOf(e.category)===name).sort(compareLedgerNewest);
  const paid=entries.filter(e=>e.type==='expense');
  const total=paid.reduce((n,e)=>n+e.amount,0);
  const labor=paid.filter(e=>kindOf(e.category)==='مصنعيات').reduce((n,e)=>n+e.amount,0);
  const materials=paid.filter(e=>kindOf(e.category)==='مشتريات').reduce((n,e)=>n+e.amount,0);
  const due=entries.filter(e=>e.type==='due').reduce((n,e)=>n+e.amount,0);
  return {name,total,labor,materials,other:total-labor-materials,due,entries};
 }).filter(item=>includeEmpty||item.total!==0||item.due!==0);
}
