import {type Entry,entryAllocations,compareLedgerOldest,compareLedgerNewest} from './accounts';
/** Resolve only the selected receipts, including the precise share of a split invoice. */
export function selectedExpenseFunding(entry:Entry,data:Entry[],paymentIds:string[]){
 const selected=new Set(paymentIds);
 const receipts=new Map(data.filter(e=>['income','opening'].includes(e.type)&&selected.has(e.id)).map(e=>[e.id,e]));
 return entryAllocations(entry).flatMap(a=>{const payment=receipts.get(a.paymentId);return payment?[{payment,amount:a.amount}]:[]}).sort((a,b)=>compareLedgerOldest(a.payment,b.payment));
}
/** One invoice appears once, charged only for shares funded by selected receipts. */
export function combinedPaymentExpenses(data:Entry[],paymentIds:string[]){
 return data.filter(e=>e.type==='expense').flatMap(e=>{
  const amount=selectedExpenseFunding(e,data,paymentIds).reduce((n,a)=>n+a.amount,0);
  return amount>0?[{...e,totalExpenseAmount:e.amount,amount}]:[];
 }).sort(compareLedgerNewest);
}
