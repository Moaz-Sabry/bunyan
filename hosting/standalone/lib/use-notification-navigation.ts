'use client';
import {useEffect,useRef} from 'react';
export function useNotificationNavigation(ready:boolean,onOpen:(entryId:string)=>void){
 const open=useRef(onOpen);
 useEffect(()=>{open.current=onOpen},[onOpen]);
 useEffect(()=>{
  if(!ready)return;
  const url=new URL(window.location.href),entryId=url.searchParams.get('notification');
  if(entryId){url.searchParams.delete('notification');window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);open.current(entryId)}
  const message=(event:MessageEvent)=>{if(event.data?.type==='bunyan-open-notification'&&typeof event.data.entryId==='string')open.current(event.data.entryId);if(event.data?.type==='bunyan-notification-updated')window.dispatchEvent(new Event('bunyan-ledger-saved'))};
  navigator.serviceWorker?.addEventListener('message',message);return()=>navigator.serviceWorker?.removeEventListener('message',message);
 },[ready]);
}
