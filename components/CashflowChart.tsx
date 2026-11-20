'use client';
import {useId,useMemo} from 'react';
import {validDate} from '../lib/input-validation';
import {ChartNoAxesCombined} from 'lucide-react';
import {formatMoney,isNonCashExpense,type Entry} from '../lib/accounts';
export default function CashflowChart({data,ready=true}:{data:Entry[],ready?:boolean}){
 const titleId=useId();
 const months=useMemo(()=>{
  const dated=data.filter(e=>validDate(e.date));
  const latest=dated.reduce((last,e)=>e.date>last?e.date:last,'')||new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'});
  const lastMonth=Number(latest.slice(0,4))*12+Number(latest.slice(5,7))-1;
  const rows=Array.from({length:6},(_,i)=>{const n=Math.max(lastMonth,17)-5+i;const key=String(Math.floor(n/12)).padStart(4,'0')+'-'+String(n%12+1).padStart(2,'0');return {key,label:new Intl.DateTimeFormat('ar-EG',{month:'short',timeZone:'UTC'}).format(new Date(key+'-01T12:00:00Z')),income:0,expense:0};});
  const byMonth=new Map(rows.map(row=>[row.key,row]));
  for(const entry of dated){const row=byMonth.get(entry.date.slice(0,7));if(!row)continue;if(entry.type==='income'||entry.type==='opening')row.income+=entry.amount;else if(entry.type==='expense'&&!isNonCashExpense(entry))row.expense+=entry.amount;}
  return rows;
 },[data]);
 const max=Math.max(100,...months.flatMap(row=>[row.income,row.expense]));
 const x=(i:number)=>72+i*99,y=(n:number)=>192-n/max*154;
 const points=(key:'income'|'expense')=>months.map((row,i)=>x(i)+','+y(row[key]).toFixed(1)).join(' ');
 const hasMovements=months.some(row=>row.income||row.expense);
 return <section className="panel cashflow-panel" aria-labelledby={titleId} aria-busy={!ready}><div className="panel-heading"><div><h2 id={titleId}><ChartNoAxesCombined size={21}/> حركة الخزنة</h2><p>الوارد والمصروف النقدي شهريًا · {months[0].key} — {months[5].key}</p></div><div className="cashflow-legend"><span><i className="income-dot"/>الوارد</span><span><i className="expense-dot"/>المصروف</span></div></div>{!ready?<p className="cashflow-empty" role="status">جاري تحميل حركة الخزنة…</p>:!hasMovements?<p className="cashflow-empty">هيظهر الرسم مع تسجيل حركات نقدية في الفترة.</p>:<><svg className="cashflow-chart" viewBox="0 0 640 235" role="img" aria-label="مقارنة الوارد والمصروف النقدي خلال ستة أشهر"><title>حركة الخزنة الشهرية بالجنيه المصري</title>{[0,1,2,3].map(i=>{const value=max*i/3;return <g key={i}><line x1="65" x2="586" y1={y(value)} y2={y(value)} className="chart-grid"/><text x="57" y={y(value)+4} textAnchor="end" className="chart-axis">{new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(value/100)}</text></g>})}<polygon points={'72,192 '+points('income')+' 567,192'} className="chart-income-fill"/><polyline points={points('income')} className="chart-income-line"/><polyline points={points('expense')} className="chart-expense-line"/>{months.map((row,i)=><g key={row.key}><circle cx={x(i)} cy={y(row.income)} r="4" className="chart-income-point"><title>{row.key+': وارد '+formatMoney(row.income)+' ج.م'}</title></circle><circle cx={x(i)} cy={y(row.expense)} r="4" className="chart-expense-point"><title>{row.key+': مصروف '+formatMoney(row.expense)+' ج.م'}</title></circle><text x={x(i)} y="222" textAnchor="middle" className="chart-axis">{row.label}</text></g>)}</svg><details className="cashflow-values"><summary>عرض الأرقام الشهرية</summary><div className="table-wrap"><table><caption className="sr-only">حركة الخزنة الشهرية بالجنيه المصري</caption><thead><tr><th scope="col">الشهر</th><th scope="col">الوارد</th><th scope="col">المصروف النقدي</th></tr></thead><tbody>{months.map(row=><tr key={row.key}><th scope="row">{row.key}</th><td>{formatMoney(row.income)} ج.م</td><td>{formatMoney(row.expense)} ج.م</td></tr>)}</tbody></table></div></details></>}<p className="cashflow-note">المستحقات والمصروفات المدفوعة من خارج الخزنة لا تدخل في الرسم.</p></section>
}
