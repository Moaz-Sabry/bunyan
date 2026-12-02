'use client';
import {ArrowDownLeft,ArrowUpRight,Wallet} from 'lucide-react';
import {formatMoney} from '../lib/accounts';
export default function BalanceOverview({income,expenses,historicalPaid=0,ready=true,incomeCount,expenseCount,onIncome,onExpenses,onBalance}:{income:number;expenses:number;historicalPaid?:number;ready?:boolean;incomeCount:number;expenseCount:number;onIncome:()=>void;onExpenses:()=>void;onBalance:()=>void}){
 const cards=[
  {key:'balance',label:'رصيد الخزنة',value:income-expenses+historicalPaid,count:'الرصيد النقدي المتاح',icon:Wallet,onClick:onBalance},
  {key:'income',label:'إجمالي الدفعات المستلمة',value:income,count:incomeCount+' دفعات',icon:ArrowDownLeft,onClick:onIncome},
  {key:'expense',label:'إجمالي المصروفات',value:expenses,count:expenseCount+' عمليات',icon:ArrowUpRight,onClick:onExpenses}
 ];
 const valueLength=Math.max(...cards.map(card=>formatMoney(card.value).length));
 const ratio=income>0?Math.round(Math.max(0,expenses-historicalPaid)/income*100):0;
 return <section className={'balance-overview finance-overview clarity-summary'+(valueLength>10?' clarity-wide-values':'')+(valueLength>16?' clarity-long-values':'')} aria-label="ملخص حسابات المشروع" aria-busy={!ready}><div className="finance-cards clarity-summary-grid">{cards.map(({key,label,value,count,icon:Icon,onClick})=><button type="button" className={'finance-card finance-'+key+' clarity-summary-cell'} key={key} onClick={onClick}><span className="finance-card-top clarity-summary-label"><span>{label}</span><span className="finance-icon"><Icon size={23}/></span></span><strong className="clarity-summary-value"><bdi dir="ltr">{ready?formatMoney(value):'—'}</bdi><small>ج.م</small></strong><span className="finance-card-bottom clarity-summary-detail">{ready?count:'جاري تحميل الحسابات'}</span></button>)}</div><details className="clarity-balance-info"><summary>تفاصيل الرصيد</summary><p>نسبة المصروف النقدي إلى الوارد: <strong>{ready?ratio+'%':'—'}</strong></p>{historicalPaid>0&&<p className="historical-paid-note">يشمل إجمالي المصروفات {formatMoney(historicalPaid)} ج.م مدفوعة سابقًا أو من خارج الخزنة، دون خصمها من الرصيد الحالي.</p>}</details></section>;
}
