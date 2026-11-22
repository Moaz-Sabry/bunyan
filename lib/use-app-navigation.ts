'use client';
import {useCallback,useEffect,useId,useRef,useState,type Dispatch,type SetStateAction} from 'react';
const activeLayers=new Set<string>();
export function sectionHistoryTarget(previous:Record<string,unknown>|null,scope:string,value:string){const base=previous||{},state:Record<string,unknown>={...base,bunyanSection:{scope,value}};delete state.bunyanLayer;return {replace:!!base.bunyanLayer,state}}
export function useSectionState<T extends string>(initial:T,scope:string):[T,Dispatch<SetStateAction<T>>]{
 const [value,setValue]=useState(initial),current=useRef(value);
 const navigate=useCallback<Dispatch<SetStateAction<T>>>(next=>{
  const resolved=typeof next==='function'?next(current.current):next;
  if(resolved===current.current)return;
  const target=sectionHistoryTarget(window.history.state,scope,resolved);
  if(target.replace)window.history.replaceState(target.state,'');else window.history.pushState(target.state,'');
  current.current=resolved;setValue(resolved);window.scrollTo({top:0,behavior:'instant'});
 },[scope]);
 useEffect(()=>{
  window.history.replaceState({...window.history.state,bunyanSection:{scope,value:current.current}},'');
  const back=(event:PopStateEvent)=>{const saved=event.state?.bunyanSection;if(saved?.scope===scope&&typeof saved.value==='string'){current.current=saved.value as T;setValue(saved.value as T)}};
  window.addEventListener('popstate',back);return()=>window.removeEventListener('popstate',back);
 },[scope]);
 return [value,navigate];
}
export function useAppLayerBack(onClose:()=>void,enabled=true){
 const id=useId(),close=useRef(onClose),alive=useRef(false);close.current=onClose;
 useEffect(()=>{
  if(!enabled)return;
  alive.current=true;
  const previous=window.history.state?.bunyanLayer;
  if(previous!==id){const state={...window.history.state,bunyanLayer:id};if(previous&&!activeLayers.has(previous))window.history.replaceState(state,'');else window.history.pushState(state,'')}
  activeLayers.add(id);
  const back=(event:PopStateEvent)=>{if(event.state?.bunyanLayer!==id)close.current()};
  window.addEventListener('popstate',back);
  return()=>{alive.current=false;activeLayers.delete(id);window.removeEventListener('popstate',back);queueMicrotask(()=>{if(!alive.current&&window.history.state?.bunyanLayer===id)window.history.back()})};
 },[enabled,id]);
}
