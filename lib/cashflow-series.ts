import {type Entry,isNonCashExpense,isSettlement} from './accounts';
import {validDate} from './input-validation';
export function cashflowSeries(data:Entry[]){
 const dated=data.filter(e=>validDate(e.date));const last=dated.reduce((v,e)=>e.date>v?e.date:v,'')||new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'});
 const end=new Date(last+'T12:00:00Z'),start=new Date(end);start.setUTCDate(start.getUTCDate()-29);if(start.getUTCFullYear()<1)start.setUTCFullYear(1,0,1);
 const days=Math.round((end.getTime()-start.getTime())/86400000)+1,count=Math.min(6,days),from=start.toISOString().slice(0,10);
 const rows=Array.from({length:count},(_,i)=>{const day=new Date(start);day.setUTCDate(day.getUTCDate()+(count===1?0:Math.round(i*(days-1)/(count-1))));return {key:day.toISOString().slice(0,10),label:new Intl.DateTimeFormat('ar-EG',{day:'numeric',month:'short',timeZone:'UTC'}).format(day),income:0,expense:0};});
 for(const entry of dated){if(entry.date<from||entry.date>last)continue;for(const row of rows){if(entry.date>row.key)continue;if(entry.type==='income'||entry.type==='opening')row.income+=entry.amount;else if(entry.type==='expense'&&!isNonCashExpense(entry))row.expense+=entry.amount;else if(isSettlement(entry))row.expense+=entry.amount;}}
 return rows;
}

