import {type Entry,compareLedgerNewest,isCashExpense,historicalPaidTotal} from './accounts';
import {workOf,kindOf} from './categories';
export type WorkBudget={workItem:string,labor:number,materials:number,version:number,updatedAt:string,updatedBy:string};
export type Agreement={id:string,party:string,workItem:string,kind:string,agreed:number,notes:string,version:number,createdAt:string,updatedAt:string};
export type EntryComment={id:string,entryId:string,body:string,authorRole:string,authorName:string,createdAt:string};
export function budgetSummary(name:string,data:Entry[],budget?:WorkBudget){
 const rows=data.filter(e=>e.type==='expense'&&!e.deletedAt&&workOf(e.category)===name);
 const actual=rows.reduce((n,e)=>n+e.amount,0),labor=rows.filter(e=>kindOf(e.category)==='مصنعيات').reduce((n,e)=>n+e.amount,0),materials=rows.filter(e=>kindOf(e.category)==='مشتريات').reduce((n,e)=>n+e.amount,0);
 const planned=budget?budget.labor+budget.materials:null;
 return {actual,labor,materials,other:actual-labor-materials,planned,remaining:planned===null?null:planned-actual};
}
export function agreementSummary(agreement:Agreement,data:Entry[]){
 const rows=data.filter(e=>e.agreementId===agreement.id&&!e.deletedAt);
 const paid=rows.filter(e=>e.type==='expense').reduce((n,e)=>n+e.amount,0);
 return {rows:rows.sort(compareLedgerNewest),paid,remaining:agreement.agreed-paid};
}
export function weeklySummary(data:Entry[],from:string,to:string){
 const active=data.filter(e=>!e.deletedAt),isIncome=(e:Entry)=>['income','opening'].includes(e.type);
 const opening=active.filter(e=>e.date<from).reduce((n,e)=>n+(isIncome(e)?e.amount:isCashExpense(e)?-e.amount:0),0);
 const rows=active.filter(e=>e.date>=from&&e.date<=to);
 const received=rows.filter(isIncome).reduce((n,e)=>n+e.amount,0),spent=rows.filter(e=>e.type==='expense').reduce((n,e)=>n+e.amount,0);
 const items=Array.from(new Set(rows.filter(e=>e.type==='expense').map(e=>workOf(e.category)))).map(name=>({name,amount:budgetSummary(name,rows).actual}));
 return {opening,received,spent,historicalPaid:historicalPaidTotal(rows),closing:opening+received-spent+historicalPaidTotal(rows),rows,items};
}
