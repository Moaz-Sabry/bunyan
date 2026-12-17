'use client';
import {useState} from 'react';
import FinancialStatement from './FinancialStatement';
import {entryHeading} from '../lib/entry-label';
import WorkItemEditor from './WorkItemEditor';
import EntryThumbnail from './EntryThumbnail';
import FirstPaymentSpendBadge from './FirstPaymentSpendBadge';
import {useProjectIdentity} from './ProjectGate';
import EntryDate from './EntryDate';
import Pagination from './Pagination';
import {usePagination} from '../lib/use-pagination';
import {ChevronDown,FileText} from 'lucide-react';
import {type Entry,formatMoney as money,compareStatementOldest} from '../lib/accounts';
import {kindOf,workOf,kindsFor} from '../lib/categories';
import {buildWorkItemSummary} from '../lib/work-item-summary';
type Item=ReturnType<typeof buildWorkItemSummary>[number];
function WorkItemCard({item,index,kinds,recipientOptional,canEdit,onChanged,onStatement,data}:{item:Item,index:number,kinds:string[],recipientOptional?:boolean,canEdit:boolean,onChanged?:()=>void,onStatement:()=>void,data:Entry[]}){
 const pages=usePagination([...item.entries].sort(compareStatementOldest),10,item.name+'|'+item.entries.map(e=>e.id).join(',')),single=kinds.length===1&&kinds[0]==='مصروف';
 const parts=Array.from(new Set([...kinds,...item.entries.map(e=>kindOf(e.category)).filter(Boolean)]));
 return <article className="owner-item-card">
  <div className="owner-item-title"><EntryThumbnail entry={{type:'expense',description:item.name,category:item.name}}/><h2>{item.name}</h2><small className="work-item-number">{String(index+1).padStart(2,'0')}</small>{canEdit&&onChanged&&<WorkItemEditor name={item.name} kinds={kinds} recipientOptional={recipientOptional} onSaved={onChanged}/>}</div>
  <div className={'owner-item-amounts'+(single?' is-single':'')}><div className="owner-item-total"><span>إجمالي البند</span><strong>{money(item.total)} <small>ج.م</small></strong></div>{!single&&<div className="owner-item-split">{parts.map(kind=><div key={kind}><span>{kind}</span><b>{money(item.entries.filter(e=>e.type==='expense'&&kindOf(e.category)===kind).reduce((n,e)=>n+e.amount,0))} <small>ج.م</small></b></div>)}</div>}</div>
  {item.due>0&&<p className="owner-item-other">مستحقات غير مدفوعة: {money(item.due)} ج.م</p>}
  <div className="work-item-actions"><button type="button" className="work-item-statement" onClick={onStatement}><FileText size={17}/>كشف حساب البند</button></div>
  <details className="owner-item-details"><summary><span>عمليات البند</span><small>{item.entries.length} عمليات</small><ChevronDown size={17}/></summary><div className="table-wrap"><table className="mobile-record-table"><thead><tr><th>التاريخ</th><th>البيان / الجهة</th><th>التصنيف</th><th>المبلغ</th></tr></thead><tbody>{pages.items.map(e=><tr key={e.id}><td data-label="التاريخ" className="date-cell owner-item-entry-date"><EntryDate entry={e}/></td><td data-label="البيان / الجهة" data-wide="true" className="owner-item-entry-description"><b>{entryHeading(e)}</b><FirstPaymentSpendBadge entry={e} data={data}/><small>{e.party}</small></td><td data-label="التصنيف" className="owner-item-entry-kind">{e.type==='due'?<span className="badge due">مستحق</span>:kindOf(e.category)||'مصروف سابق'}</td><td data-label="المبلغ" className="owner-item-entry-amount"><bdi dir="ltr">{money(e.amount)}</bdi><small>ج.م</small></td></tr>)}</tbody></table></div><Pagination state={pages} label={'صفحات عمليات '+item.name}/></details>
 </article>;
}
export default function OwnerWorkItems({rows,names,itemKinds={},itemRecipientOptional={},onChanged,data=rows}:{rows:Entry[],data?:Entry[],names:string[],itemKinds?:Record<string,string[]>,itemRecipientOptional?:Record<string,boolean>,onChanged?:()=>void}){
 const identity=useProjectIdentity(),groups=buildWorkItemSummary(rows,names,true),[statement,setStatement]=useState('');
 return <><div className="owner-item-cards">{groups.map((item,index)=><WorkItemCard key={item.name} item={item} data={data} index={index} kinds={kindsFor(item.name,itemKinds)} recipientOptional={itemRecipientOptional[item.name]} canEdit={identity.role==='admin'} onChanged={onChanged} onStatement={()=>setStatement(item.name)}/>)}</div>{statement&&<FinancialStatement category={statement} rows={rows.filter(e=>e.type==='expense'&&workOf(e.category)===statement)} data={data} titleOverride={'كشف حساب '+statement} onClose={()=>setStatement('')}/>}</>;
}

