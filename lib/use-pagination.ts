'use client';
import {useState} from 'react';
export function pageNumbers(page:number,count:number):(number|'gap')[]{
 const numbers=Array.from(new Set([1,count,...Array.from({length:5},(_,i)=>page+i-2)])).filter(n=>n>=1&&n<=count).sort((a,b)=>a-b);
 const result:(number|'gap')[]=[];for(const n of numbers){const last=result[result.length-1];if(typeof last==='number'&&n-last>1)result.push('gap');result.push(n)}return result;
}
export function usePagination<T>(items:T[],size:number,scope:string){
 const [selection,setSelection]=useState({scope,page:1});
 const count=Math.max(1,Math.ceil(items.length/size)),page=selection.scope===scope?Math.min(selection.page,count):1,start=(page-1)*size;
 return {page,count,total:items.length,from:items.length?start+1:0,to:Math.min(start+size,items.length),items:items.slice(start,start+size),setPage:(next:number)=>setSelection({scope,page:Math.max(1,Math.min(count,next))})};
}
export type PaginationState=Pick<ReturnType<typeof usePagination>, 'page'|'count'|'total'|'from'|'to'|'setPage'>;
