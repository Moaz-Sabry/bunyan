'use client';
import StatementPortal from './StatementPortal';
import EntryDate from './EntryDate';
import BrandMark from './BrandMark';
import {useState} from 'react';
import {Printer,X} from 'lucide-react';
import {Entry,formatMoney as money,paymentExpenses,paymentSettlements,compareStatementOldest,historicalPaidTotal,isNonCashExpense,isSettlement,cachedStatementBalances} from '../lib/accounts';
import {workOf,kindOf} from '../lib/categories';
import {displayDate} from '../lib/display-date';
import {printReport} from '../lib/print-report';
import Credit from './Credit';
import {entryHeading} from '../lib/entry-label';
type Props={rows:Entry[],data:Entry[],from?:string,to?:string,category?:string,initialMode?:'all'|'expense'|'income',titleOverride?:string,onClose:()=>void};
export default function FinancialStatement({rows,data,from,to,category,onClose,initialMode='all',titleOverride}:Props){
 const [mode,setMode]=useState<'all'|'expense'|'income'>(category?'expense':initialMode);
 const showCash=mode==='all'&&!category&&initialMode==='all'&&!titleOverride;
 const payments=rows.filter(e=>['income','opening'].includes(e.type)).sort(compareStatementOldest);
 const expenses=rows.filter(e=>e.type==='expense').sort(compareStatementOldest);
 const settlements=rows.filter(isSettlement).sort(compareStatementOldest);
 const received=payments.reduce((n,e)=>n+e.amount,0),spent=expenses.reduce((n,e)=>n+e.amount,0);
 const returned=settlements.reduce((n,e)=>n+e.amount,0);
 const movements=[...payments,...expenses,...settlements].sort(compareStatementOldest);
 const balances=cachedStatementBalances(data);
 const cashBalance=data.reduce((n,e)=>n+(['income','opening'].includes(e.type)?e.amount:(e.type==='expense'&&!isNonCashExpense(e)||isSettlement(e))?-e.amount:0),0)+historicalPaidTotal(data);
 const title=titleOverride||(category?'كشف حساب '+category:mode==='expense'?'تقرير المصروفات':mode==='income'?'تقرير الدفعات':'حركة الخزنة');
 const widths=mode==='income'?[14,25,18,15,14,14]:mode==='expense'?(category?[15,42,25,18]:[14,32,18,20,16]):showCash?[14,28,18,13,13,14]:[14,34,24,14,14];
 return <StatementPortal onClose={onClose}><div className="statement-overlay financial-statement" role="dialog" aria-modal="true" aria-labelledby="financial-statement-title"><section className="statement-sheet">
 <div className="statement-toolbar">{!category&&<label>نوع التقرير<select aria-label="نوع التقرير" value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="all">كل الحركات</option><option value="expense">المصروفات فقط</option><option value="income">الدفعات فقط</option></select></label>}<div><button className="primary" onClick={()=>void printReport('بُنيان - '+title)}><Printer size={17}/> طباعة / حفظ PDF</button><button className="statement-close" onClick={onClose} aria-label="إغلاق البيان"><X/><span>رجوع للقسم</span></button></div></div>
 <div className={'statement-paper '+(category?'category-statement':'')}><header className="statement-header"><div className="statement-brand"><BrandMark/><small>أعمال برج العاصمة</small></div><div><h1 id="financial-statement-title">{title}</h1><small>تاريخ الإصدار: <bdi>{displayDate(new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'}))}</bdi></small></div></header>
 <p className="report-mobile-hint">اسحب الجدول أفقيًا لعرض باقي الأعمدة</p><p className="receipt-description">الفترة: {from?displayDate(from):'من بداية المشروع'} حتى {to?displayDate(to):'اليوم'} · وفق التصفية المختارة</p>
 <div className={'statement-totals '+(mode!=='all'?'single-report-total':'')}>{mode!=='expense'&&<div><span>إجمالي الدفعات</span><strong>{money(received)} <small>ج.م</small></strong></div>}{mode!=='income'&&<div><span>إجمالي المصروفات</span><strong>{money(spent)} <small>ج.م</small></strong></div>}{mode==='all'&&settlements.length>0&&<div><span>إجمالي التسويات</span><strong>{money(returned)} <small>ج.م</small></strong></div>}{showCash&&<div><span>رصيد الخزنة الحالي</span><strong>{money(cashBalance)} <small>ج.م</small></strong></div>}</div>
 <div className="statement-section-title"><h2>{mode==='expense'?'المصروفات':mode==='income'?'الدفعات الواردة':'بيان الحركات'}</h2><span>{mode==='expense'?expenses.length:mode==='income'?payments.length:movements.length} عمليات</span></div>
 <div className="table-wrap"><table className={'financial-table report-'+mode+' '+(mode==='all'?'movement-statement-table':'')}><colgroup>{widths.map((width,i)=><col key={i} style={{width:width+'%'}}/>)}</colgroup>
 {mode==='income'?<><thead><tr><th>التاريخ</th><th>بيان الدفعة</th><th>صاحب الدفعة</th><th>المبلغ</th><th>المصروف منها</th><th>المتبقي</th></tr></thead><tbody>{payments.map(e=>{const used=paymentExpenses(data,e.id).reduce((n,r)=>n+r.amount,0),refund=paymentSettlements(data,e.id).reduce((n,r)=>n+r.amount,0);return <tr key={e.id}><td className="date-cell"><EntryDate entry={e}/></td><td>{e.description}<small>{e.method}</small></td><td>{e.party}</td><td className="report-amount">{money(e.amount)}</td><td className="report-amount">{money(used)}</td><td className="report-amount">{money(e.amount-used-refund)}{refund>0&&<small> بعد تسويات {money(refund)}</small>}</td></tr>})}{!payments.length&&<tr><td colSpan={6}>لا توجد دفعات في الفترة المختارة.</td></tr>}</tbody></>:
 mode==='expense'?<><thead><tr><th>التاريخ</th><th>بيان المصروف</th>{!category&&<th>البند</th>}<th>الجهة</th><th>المبلغ</th></tr></thead><tbody>{expenses.map(e=><tr key={e.id}><td className="date-cell"><EntryDate entry={e}/></td><td>{e.description}{isNonCashExpense(e)&&<small>مدفوع من خارج الخزنة</small>}</td>{!category&&<td>{workOf(e.category)}<small>{kindOf(e.category)}</small></td>}<td>{e.party}</td><td className="report-amount">{money(e.amount)}</td></tr>)}{!expenses.length&&<tr><td colSpan={category?4:5}>لا توجد مصروفات في الفترة المختارة.</td></tr>}</tbody><tfoot><tr><td colSpan={category?3:4}>إجمالي المصروفات</td><td className="report-amount">{money(spent)}</td></tr></tfoot></>:
 <><thead><tr><th>التاريخ</th><th>البيان / الجهة</th><th>البند / الحركة</th><th>وارد</th><th>صادر</th>{showCash&&<th>رصيد الخزنة</th>}</tr></thead><tbody>{movements.map(e=>{const receipt=['income','opening'].includes(e.type);return <tr key={e.id} className={receipt?'statement-receipt-row':''}><td className="date-cell"><EntryDate entry={e}/></td><td><b>{entryHeading(e)}</b><small>{e.party}</small></td><td>{receipt?(e.type==='opening'?'رصيد افتتاحي':'دفعة واردة'):isSettlement(e)?'تسوية':workOf(e.category)}{!receipt&&!isSettlement(e)&&<small>{kindOf(e.category)}</small>}{isNonCashExpense(e)&&<small>مدفوع من خارج الخزنة</small>}</td><td className="report-amount">{receipt?money(e.amount):'—'}</td><td className="report-amount">{receipt?'—':money(e.amount)}</td>{showCash&&<td className="report-amount">{money(balances.get(e.id)?.after??cashBalance)}</td>}</tr>})}{!movements.length&&<tr><td colSpan={showCash?6:5}>لا توجد حركات في الفترة المختارة.</td></tr>}</tbody><tfoot><tr><td colSpan={3}>الإجمالي</td><td className="report-amount">{money(received)}</td><td className="report-amount">{money(spent+returned)}</td>{showCash&&<td className="report-amount">{money(cashBalance)}</td>}</tr></tfoot></>}
 </table></div>{mode==='income'&&<p className="statement-note">المصروف والمتبقي من الدفعة حسب جميع مصروفاتها المرتبطة حتى إصدار التقرير.</p>}<p className="statement-note">{showCash&&<>رصيد الحركة من جميع حركات الخزنة وفق تاريخ العملية، ولا يتغير بالتصفية. </>}جميع المبالغ بالجنيه المصري. المصروفات تشمل المدفوع من خارج الخزنة، ولا تشمل المستحقات غير المدفوعة.</p><div className="statement-bottom"><span>أعمال برج العاصمة</span><Credit/></div></div>
 </section></div></StatementPortal>
}

