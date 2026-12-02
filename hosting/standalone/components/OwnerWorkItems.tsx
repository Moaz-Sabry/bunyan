'use client';
import {useId,useState} from 'react';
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

function WorkItemCard({item,kinds,canEdit,onChanged,onStatement,data}:{item:Item,kinds:string[],canEdit:boolean,onChanged?:()=>void,onStatement:()=>void,data:Entry[]}){
 const [expanded,setExpanded]=useState(false);
 const detailId=useId(),toggleId=useId();
 const pages=usePagination([...item.entries].sort(compareStatementOldest),10,item.name+'|'+item.entries.map(e=>e.id).join(','));
 const single=kinds.length===1&&kinds[0]==='مصروف';
 const parts=Array.from(new Set([...kinds,...item.entries.map(e=>kindOf(e.category)).filter(Boolean)]));

 return <article className="owner-item-card clarity-item" data-expanded={expanded}>
  <div className="clarity-item-row">
   <h2 className="clarity-item-heading">
    <button type="button" id={toggleId} className="clarity-item-toggle" aria-expanded={expanded} aria-controls={detailId} aria-label={(expanded?'إخفاء عمليات بند ':'عرض عمليات بند ')+item.name} onClick={()=>setExpanded(value=>!value)}>
     <EntryThumbnail entry={{type:'expense',description:item.name,category:item.name}}/>
     <span className="clarity-item-name">{item.name}</span>
     <ChevronDown size={20} className="clarity-item-chevron" aria-hidden="true"/>
    </button>
   </h2>
   <div className="owner-item-total clarity-item-total">
    <span>إجمالي المصروف</span>
    <strong><bdi dir="ltr">{money(item.total)}</bdi> <small>ج.م</small></strong>
   </div>
   <div className="clarity-item-tools">
    {canEdit&&onChanged&&<WorkItemEditor name={item.name} kinds={kinds} onSaved={onChanged}/>}
    <button type="button" className="work-item-statement" onClick={onStatement} aria-label={'كشف حساب بند '+item.name}><FileText size={17}/>كشف حساب البند</button>
   </div>
  </div>
  {item.due>0&&<p className="owner-item-other clarity-item-due">مستحقات غير مدفوعة: <bdi dir="ltr">{money(item.due)}</bdi> ج.م</p>}
  <div id={detailId} role="region" aria-labelledby={toggleId} className="owner-item-details clarity-item-details" hidden={!expanded}>
   <div className="clarity-item-detail-heading"><h3>عمليات البند</h3><span>{item.entries.length} عمليات</span></div>
   {!single&&<div className="owner-item-split clarity-item-split">{parts.map(kind=><div key={kind}><span>{kind}</span><b><bdi dir="ltr">{money(item.entries.filter(e=>e.type==='expense'&&kindOf(e.category)===kind).reduce((total,entry)=>total+entry.amount,0))}</bdi> <small>ج.م</small></b></div>)}</div>}
   {item.entries.length?<>
    <div className="table-wrap clarity-item-table"><table className="mobile-record-table"><thead><tr><th>التاريخ</th><th>البيان / الجهة</th><th>التصنيف</th><th>المبلغ</th></tr></thead><tbody>{pages.items.map(entry=><tr key={entry.id}>
     <td data-label="التاريخ" className="date-cell owner-item-entry-date"><EntryDate entry={entry}/></td>
     <td data-label="البيان / الجهة" data-wide="true" className="owner-item-entry-description"><b>{entryHeading(entry)}</b><FirstPaymentSpendBadge entry={entry} data={data}/><small>{entry.party}</small></td>
     <td data-label="التصنيف" className="owner-item-entry-kind">{entry.type==='due'?<span className="badge due">مستحق</span>:kindOf(entry.category)||'مصروف سابق'}</td>
     <td data-label="المبلغ" className={'owner-item-entry-amount'+(entry.type==='expense'?' orange-text':'')}><bdi dir="ltr">{money(entry.amount)}</bdi><small>ج.م</small></td>
    </tr>)}</tbody></table></div>
    <Pagination state={pages} label={'صفحات عمليات '+item.name}/>
   </>:<p className="clarity-item-empty">لا توجد عمليات مسجّلة لهذا البند بعد.</p>}
  </div>
 </article>;
}

export default function OwnerWorkItems({rows,names,itemKinds={},onChanged,data=rows}:{rows:Entry[],data?:Entry[],names:string[],itemKinds?:Record<string,string[]>,onChanged?:()=>void}){
 const identity=useProjectIdentity(),groups=buildWorkItemSummary(rows,names,true),[statement,setStatement]=useState('');
 return <><div className="owner-item-cards clarity-items">{groups.map(item=><WorkItemCard key={item.name} item={item} data={data} kinds={kindsFor(item.name,itemKinds)} canEdit={identity.role==='admin'} onChanged={onChanged} onStatement={()=>setStatement(item.name)}/>)}</div>{statement&&<FinancialStatement category={statement} rows={rows.filter(entry=>entry.type==='expense'&&workOf(entry.category)===statement)} data={data} titleOverride={'كشف حساب '+statement} onClose={()=>setStatement('')}/>}</>;
}
