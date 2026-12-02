'use client';
import {type Entry,formatMoney} from '../lib/accounts';
import {buildWorkItemSummary} from '../lib/work-item-summary';
import EntryThumbnail from './EntryThumbnail';
export default function WorkItemPreview({data,names,onOpen}:{data:Entry[];names:string[];onOpen:()=>void}){
 const groups=buildWorkItemSummary(data,names,true),active=groups.filter(item=>item.entries.length>0),visible=(active.length?active:groups).slice(0,5);
 if(!visible.length)return null;
 return <section className="clarity-work-preview" aria-label="ملخص بنود البناء"><div className="clarity-section-title"><div><h2>بنود البناء</h2><p>مصروفات كل بند في مكان واحد</p></div><button type="button" className="text-button" onClick={onOpen}>عرض كل البنود</button></div><div className="clarity-work-preview-list">{visible.map(item=><button type="button" key={item.name} className="clarity-work-preview-row" onClick={onOpen} aria-label={'عرض بنود البناء — '+item.name}><EntryThumbnail entry={{type:'expense',category:item.name,description:item.name}}/><strong>{item.name}</strong><span><bdi dir="ltr">{formatMoney(item.total)}</bdi><small>ج.م</small></span></button>)}</div></section>;
}
