'use client';
import {ArrowDownLeft,ArrowUpRight,Undo2} from 'lucide-react';
import {formatMoney,isSettlement,type Entry} from '../lib/accounts';

export default function MonthlySummary({data}:{data:Entry[]}){
 const month=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit'}).format(new Date());
 const rows=data.filter(entry=>!entry.deletedAt&&entry.date.startsWith(month));
 const income=rows.filter(entry=>['income','opening'].includes(entry.type)).reduce((sum,entry)=>sum+entry.amount,0);
 const expenses=rows.filter(entry=>entry.type==='expense').reduce((sum,entry)=>sum+entry.amount,0);
 const settlements=rows.filter(entry=>isSettlement(entry)).reduce((sum,entry)=>sum+entry.amount,0);
 return <section className="panel monthly-summary" aria-label="ملخص الشهر الحالي">
  <div className="panel-heading"><div><h2>ملخص الشهر</h2><p>{month.replace('-', ' / ')}</p></div><span className="monthly-summary-caption">الوارد والمصروف والتسويات</span></div>
  {rows.length?<div className="monthly-summary-grid">
   <div className="monthly-summary-card monthly-income"><span><ArrowDownLeft size={17}/> الوارد</span><strong><bdi>{formatMoney(income)}</bdi> <small>ج.م</small></strong></div>
   <div className="monthly-summary-card monthly-expense"><span><ArrowUpRight size={17}/> المصروف</span><strong><bdi>{formatMoney(expenses)}</bdi> <small>ج.م</small></strong></div>
   <div className="monthly-summary-card monthly-settlement"><span><Undo2 size={17}/> التسويات</span><strong><bdi>{formatMoney(settlements)}</bdi> <small>ج.م</small></strong></div>
  </div>:<div className="monthly-summary-empty">لا توجد حركة مسجلة هذا الشهر.</div>}
 </section>;
}

