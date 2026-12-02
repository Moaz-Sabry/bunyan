'use client';
import {useId,useState} from 'react';
import {Plus,Search,SlidersHorizontal,X} from 'lucide-react';
export default function OverviewActions({canAdd,onAdd,onIncome,onBrowse,onFilter,query,onQuery}:{canAdd:boolean;onAdd:()=>void;onIncome?:()=>void;onBrowse:()=>void;onFilter:()=>void;query:string;onQuery:(query:string)=>void}){
 const [open,setOpen]=useState(false),id=useId();
 return <div className="overview-actions"><div className="overview-action-row"><button type="button" className="primary" onClick={canAdd?onAdd:onBrowse}>{canAdd?<><Plus size={19}/>إضافة مصروف</>:'عرض العمليات'}</button>{canAdd&&onIncome&&<button type="button" className="secondary" onClick={onIncome}><Plus size={18}/>إضافة دفعة</button>}<button type="button" className="reference-tool" aria-label="بحث في العمليات" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)}><Search size={20}/></button><button type="button" className="reference-tool" aria-label="تصفية العمليات" onClick={onFilter}><SlidersHorizontal size={20}/></button></div>{open&&<label className="reference-inline-search" id={id}><Search size={17}/><input autoFocus aria-label="بحث في آخر العمليات" placeholder="ابحث في العمليات…" value={query} onChange={e=>onQuery(e.target.value)}/>{query&&<button type="button" aria-label="مسح البحث" onClick={()=>onQuery('')}><X size={16}/></button>}</label>}</div>;
}
