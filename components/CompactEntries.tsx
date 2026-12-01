'use client';
import EntryThumbnail from './EntryThumbnail';
import FirstPaymentSpendBadge from './FirstPaymentSpendBadge';
import RecentTransactions from './RecentTransactions';
import MovementBalance from './MovementBalance';
import {entryHeading} from '../lib/entry-label';
import {workOf,kindOf} from '../lib/categories';
import ReviewStatus from './ReviewStatus';
import EntryDate from './EntryDate';
import {ChevronLeft,ArrowDownLeft,ArrowUpRight,FileText} from 'lucide-react';
import {Entry,formatMoney} from '../lib/accounts';
const labels:Record<string,string>={income:'دفعة واردة',opening:'رصيد افتتاحي',expense:'مصروف',due:'مستحق'};
export default function CompactEntries({rows,data,onOpen,dense=false}:{rows:Entry[],data:Entry[],onOpen:(entry:Entry)=>void,dense?:boolean}){
 if(dense)return <RecentTransactions rows={rows} data={data} onOpen={onOpen}/>;
 return <div className="compact-entries">{rows.map(entry=><button key={entry.id} type="button" className={'compact-entry '+entry.type} onClick={()=>onOpen(entry)} aria-label={'تفاصيل '+entryHeading(entry)}><EntryThumbnail entry={entry}/><span className="compact-entry-copy"><b>{entryHeading(entry)}</b><FirstPaymentSpendBadge entry={entry} data={data}/><MovementBalance entry={entry} data={data}/><span className="compact-entry-meta"><EntryDate entry={entry}/><span>·</span><small>{labels[entry.type]||entry.type}</small>{['expense','due'].includes(entry.type)&&<small className="compact-entry-category">{kindOf(entry.category)&&kindOf(entry.category)+' · '}{workOf(entry.category)}</small>}</span><small className="entry-attribution">بواسطة: {entry.createdBy||'غير مسجّل للقديم'}</small><ReviewStatus entry={entry}/></span><span className="compact-entry-value"><strong>{formatMoney(entry.amount)}</strong><span><small>ج.م</small><ChevronLeft size={15}/></span></span></button>)}</div>
}
