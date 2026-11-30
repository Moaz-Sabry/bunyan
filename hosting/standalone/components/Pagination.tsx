'use client';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {pageNumbers,type PaginationState} from '../lib/use-pagination';
export default function Pagination({state,label='صفحات العمليات'}:{state:PaginationState,label?:string}){
 if(state.count<=1)return null;
 return <div className="ledger-pagination"><span className="pagination-range" role="status">عرض {state.from}–{state.to} من {state.total}</span><nav aria-label={label}><button type="button" aria-label="الصفحة السابقة" disabled={state.page===1} onClick={()=>state.setPage(state.page-1)}><ChevronRight size={17}/></button>{pageNumbers(state.page,state.count).map((n,i)=>n==='gap'?<span className="pagination-gap" key={'gap-'+i}>…</span>:<button type="button" key={n} aria-label={'الصفحة '+n} aria-current={n===state.page?'page':undefined} onClick={()=>state.setPage(n)}>{n}</button>)}<button type="button" aria-label="الصفحة التالية" disabled={state.page===state.count} onClick={()=>state.setPage(state.page+1)}><ChevronLeft size={17}/></button></nav></div>;
}
