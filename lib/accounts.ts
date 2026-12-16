import {displayDate} from './display-date';
export type Attachment={id:string,entryId:string,name:string,mime:string,size:number};
export type PaymentAllocation={paymentId:string,amount:number};
export type Entry={createdBy?:string|null,createdById?:string|null,updatedBy?:string|null,id:string,type:string,date:string,time?:string|null,amount:number,category:string,party:string,description:string,method:string,ref:string,attachments?:Attachment[],reference?:string|null,reviewStatus?:string,reviewedAt?:string|null,reviewedBy?:string|null,createdAt?:string|null,updatedAt?:string|null,version?:number,deletedAt?:string|null,agreementId?:string|null,paymentId?:string|null,paymentAllocations?:PaymentAllocation[],totalExpenseAmount?:number};
export const HISTORICAL_PAID_METHOD='مدفوع سابقًا قبل الرصيد الافتتاحي';
export const NON_CASH_PAID_METHOD='مدفوع خارج رصيد المشروع';
export const isHistoricalExpense=(e:Pick<Entry,'type'|'method'>)=>e.type==='expense'&&e.method===HISTORICAL_PAID_METHOD;
export const isNonCashExpense=(e:Pick<Entry,'type'|'method'>)=>isHistoricalExpense(e)||(e.type==='expense'&&e.method===NON_CASH_PAID_METHOD);
export const isCashExpense=(e:Pick<Entry,'type'|'method'>)=>e.type==='expense'&&!isNonCashExpense(e);
/** A settlement returns unused money from a receipt; it is cash outflow, not an expense. */
export const isSettlement=(e:Pick<Entry,'type'>)=>e.type==='settlement';
export const historicalPaidTotal=(rows:Entry[])=>rows.filter(isNonCashExpense).reduce((n,e)=>n+e.amount,0);
export const formatMoney=(n:number)=>new Intl.NumberFormat('en-US',{minimumFractionDigits:0,maximumFractionDigits:2}).format(n/100);
/** Older expenses keep their original payment link until they are edited. */
export function entryAllocations(entry:Entry):PaymentAllocation[]{
 if(entry.type!=='expense'||isNonCashExpense(entry))return [];
 return entry.paymentAllocations?.length?entry.paymentAllocations:entry.paymentId?[{paymentId:entry.paymentId,amount:entry.amount}]:[];
}
export function paymentExpenses(data:Entry[],id:string){
 return data.filter(e=>e.type==='expense').flatMap(e=>{const allocation=entryAllocations(e).find(a=>a.paymentId===id);return allocation?[{...e,totalExpenseAmount:e.amount,amount:allocation.amount}]:[]}).sort(compareLedgerNewest);
}
export function paymentSettlements(data:Entry[],id:string){
 return data.filter(e=>isSettlement(e)&&e.paymentId===id&&!e.deletedAt).sort(compareLedgerNewest);
}
/** Original allocated shares remain available to accounting exports. */
export function fundingAllocationDescription(entry:Entry,data:Entry[]){
 if(isNonCashExpense(entry))return entry.method;
 return entryAllocations(entry).map(a=>(data.find(p=>p.id===a.paymentId)?.description||'دفعة واردة')+' ('+formatMoney(a.amount)+' ج.م)').join(' + ')||'غير مرتبط بدفعة محددة';
}
/** Identify each source receipt by its own date and full amount, not this expense's share. */
export function fundingDescription(entry:Entry,data:Entry[]){
 if(isNonCashExpense(entry))return entry.method;
 return entryAllocations(entry).map(allocation=>{
  const payment=data.find(row=>row.id===allocation.paymentId&&!row.deletedAt&&['income','opening'].includes(row.type));
  if(!payment)return 'دفعة غير متاحة';
  return (payment.description||(payment.type==='opening'?'رصيد افتتاحي':'دفعة واردة'))+' — '+displayDate(payment.date)+' — مبلغ الدفعة: '+formatMoney(payment.amount)+' ج.م';
 }).join(' + ')||'غير مرتبط بدفعة محددة';
}
const fundingStartCache=new WeakMap<Entry[],Map<string,Entry[]>>();
/** First expense in the complete statement's chronological order, independent of pages/filters. */
export function firstFundingPayments(entry:Entry,data:Entry[]):Entry[]{
 if(entry.deletedAt||!isCashExpense(entry))return [];
 let starts=fundingStartCache.get(data);
 if(!starts){
  starts=new Map();
  const sources=new Map(data.filter(row=>!row.deletedAt&&['income','opening'].includes(row.type)).map(row=>[row.id,row]));
  const seen=new Set<string>();
  for(const expense of data.filter(row=>!row.deletedAt&&isCashExpense(row)).sort(compareLedgerOldest)){
   for(const allocation of entryAllocations(expense)){
    const payment=sources.get(allocation.paymentId);
    if(!payment||seen.has(payment.id)||!Number.isSafeInteger(allocation.amount)||allocation.amount<=0)continue;
    seen.add(payment.id);const list=starts.get(expense.id)||[];list.push(payment);starts.set(expense.id,list);
   }
  }
  fundingStartCache.set(data,starts);
 }
 return starts.get(entry.id)||[];
}
export function allocateOldest(data:Entry[],amount:number,excludeId?:string):PaymentAllocation[]{
 let remaining=amount;const result:PaymentAllocation[]=[];
 for(const p of data.filter(e=>['income','opening'].includes(e.type)&&e.id!==excludeId).sort(compareLedgerOldest)){
  const spent=paymentExpenses(data.filter(e=>e.id!==excludeId),p.id).reduce((n,e)=>n+e.amount,0);
  const returned=paymentSettlements(data,p.id).reduce((n,e)=>n+e.amount,0);
  const available=Math.max(0,p.amount-spent-returned);
  const adjustedShare=Math.min(available,remaining);
  if(adjustedShare>0){result.push({paymentId:p.id,amount:adjustedShare});remaining-=adjustedShare}
  if(remaining<=0)break;
 }
 return result;
}

export const entryReference=(e:Pick<Entry,'id'|'reference'>)=>e.reference||'BN-'+e.id;

export const validOperationTime=(value:unknown):value is string=>typeof value==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value);
export function cairoTime(now=new Date()){
 return new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
}
export function operationTimeText(entry:Pick<Entry,'time'>){
 if(!validOperationTime(entry.time))return '';
 const [hour,minute]=entry.time.split(':');const h=Number(hour);
 return `${h%12||12}:${minute} ${h<12?'ص':'م'}`;
}
// Read newest lists from bottom to top: each day starts with its receipt. Unknown times stay unknown.
function compareDayEntries(a:Entry,b:Entry,direction:number){
 const receipt=(e:Entry)=>['income','opening'].includes(e.type)?0:1;
 const at=validOperationTime(a.time)?a.time:null,bt=validOperationTime(b.time)?b.time:null;
 return direction*(receipt(a)-receipt(b))||Number(at===null)-Number(bt===null)
  ||(at&&bt?direction*at.localeCompare(bt):0)
  ||direction*(a.createdAt||'').localeCompare(b.createdAt||'')
  ||direction*(a.reference||'').localeCompare(b.reference||'',undefined,{numeric:true})
  ||direction*a.id.localeCompare(b.id);
}
/** Newest at the top; same-day receipts sit below expenses, opening balance last. */
function compareInsertionNewest(a:Entry,b:Entry){return Number(a.type==='opening')-Number(b.type==='opening')||(b.createdAt||b.date+'T00:00:00Z').localeCompare(a.createdAt||a.date+'T00:00:00Z')||b.date.localeCompare(a.date)||compareDayEntries(a,b,-1)}
/** Display order follows operation date and time, independent of entry creation. */
export function compareLedgerNewest(a:Entry,b:Entry){return b.date.localeCompare(a.date)||Number(!validOperationTime(a.time))-Number(!validOperationTime(b.time))||(validOperationTime(a.time)&&validOperationTime(b.time)?b.time.localeCompare(a.time):0)||(b.createdAt||'').localeCompare(a.createdAt||'')||b.id.localeCompare(a.id)}
/** Display statements strictly by operation date, including historical non-cash expenses. */
export function compareStatementOldest(a:Entry,b:Entry){return a.date.localeCompare(b.date)||compareDayEntries(a,b,1)}
/** Funding allocation prioritizes opening balances, then the oldest receipts. */
export function compareLedgerOldest(a:Entry,b:Entry){return Number(b.type==='opening')-Number(a.type==='opening')||a.date.localeCompare(b.date)||compareDayEntries(a,b,1)}

/** Cash movement balances in insertion order; filters never change the running balance. */
export function movementBalances(data:Entry[]){
 let balance=0;const result=new Map<string,{before:number,after:number}>();
 for(const e of [...data].filter(e=>!e.deletedAt).sort((a,b)=>-compareInsertionNewest(a,b))){
  const before=balance;
  if(['income','opening'].includes(e.type))balance+=e.amount;
  else if(isCashExpense(e)||isSettlement(e))balance-=e.amount;
  result.set(e.id,{before,after:balance});
 }
 return result;
}
// React replaces the data array when records change; share one calculation across its rows.
const renderedBalances=new WeakMap<Entry[],ReadonlyMap<string,{before:number,after:number}>>();
export function cachedMovementBalances(data:Entry[]){let result=renderedBalances.get(data);if(!result){result=movementBalances(data);renderedBalances.set(data,result)}return result}
/** Statement balances follow operation dates across the complete active ledger. */
export function statementMovementBalances(data:Entry[]){
 let balance=0;const result=new Map<string,{before:number,after:number}>();
 for(const entry of data.filter(row=>!row.deletedAt).sort(compareStatementOldest)){
  const before=balance;
  if(['income','opening'].includes(entry.type))balance+=entry.amount;
  else if(isCashExpense(entry)||isSettlement(entry))balance-=entry.amount;
  result.set(entry.id,{before,after:balance});
 }
 return result;
}
const renderedStatementBalances=new WeakMap<Entry[],ReadonlyMap<string,{before:number,after:number}>>();
export function cachedStatementBalances(data:Entry[]){let result=renderedStatementBalances.get(data);if(!result){result=statementMovementBalances(data);renderedStatementBalances.set(data,result)}return result}
export function previouslyReceived(data:Entry[],party:string,excludeId?:string){
 return data.filter(e=>!e.deletedAt&&e.id!==excludeId&&e.type==='expense'&&e.party.trim()===party.trim()).reduce((n,e)=>n+e.amount,0);
}

