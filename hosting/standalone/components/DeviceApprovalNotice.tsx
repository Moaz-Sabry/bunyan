'use client';
import {useEffect,useRef,useState} from 'react';
import {ChevronLeft,ShieldCheck} from 'lucide-react';
import {useProjectIdentity} from './ProjectGate';

type Overview={accounts?:{active:boolean;devices?:{approvalStatus?:string;requestedAt?:string|null}[]}[]};

export default function DeviceApprovalNotice({onOpenDevices}:{onOpenDevices:()=>void}){
 const identity=useProjectIdentity(),isAdmin=identity.role==='admin'&&!!identity.id;
 const [count,setCount]=useState(0),open=useRef(onOpenDevices);
 useEffect(()=>{open.current=onOpenDevices},[onOpenDevices]);
 useEffect(()=>{
  if(!isAdmin)return;
  let active=true,forbidden=false,controller:AbortController|null=null;
  setCount(0);
  async function load(){
   if(!active||forbidden||document.visibilityState==='hidden')return;
   controller?.abort();const request=new AbortController();controller=request;
   const timeout=window.setTimeout(()=>request.abort(),10000);
   try{
    const response=await fetch('/api/devices',{cache:'no-store',signal:request.signal});
    if(!active||request.signal.aborted)return;
    if(response.status===401||response.status===403){forbidden=true;setCount(0);return;}
    if(!response.ok)return;
    const overview:Overview=await response.json();
    if(!active||request.signal.aborted||!Array.isArray(overview.accounts))return;
    setCount(overview.accounts.reduce((total,account)=>total+(account.active&&Array.isArray(account.devices)?account.devices.filter(device=>device.approvalStatus==='pending'&&device.requestedAt!=null).length:0),0));
   }catch{/* A transient refresh failure keeps the last known request count. */}
   finally{window.clearTimeout(timeout);}
  }
  const refresh=()=>{void load()};
  const showDevices=()=>{open.current();window.dispatchEvent(new Event('bunyan-device-approval-refresh'));};
  const message=(event:MessageEvent)=>{
   if(event.data?.type==='bunyan-open-device-request'){showDevices();refresh();}
   if(event.data?.type==='bunyan-device-request-updated')refresh();
  };
  const url=new URL(window.location.href);
  if(url.searchParams.has('deviceRequest')){
   url.searchParams.delete('deviceRequest');window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);showDevices();
  }
  refresh();
  const timer=window.setInterval(refresh,15000);
  window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);
  window.addEventListener('bunyan-device-approval-change',refresh);
  navigator.serviceWorker?.addEventListener('message',message);
  return()=>{active=false;controller?.abort();window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('bunyan-device-approval-change',refresh);navigator.serviceWorker?.removeEventListener('message',message);};
 },[isAdmin,identity.id]);
 if(!isAdmin||count===0)return null;
 return <aside className="device-approval-notice" aria-label="طلبات اعتماد الأجهزة"><span className="device-approval-notice-icon"><ShieldCheck size={21}/></span><div role="status" aria-live="polite"><strong>طلبات دخول من أجهزة جديدة</strong><p>{count===1?'طلب واحد بانتظار موافقتك.':count.toLocaleString('ar-EG')+' طلبات بانتظار موافقتك.'}</p></div><button type="button" className="secondary" onClick={()=>{open.current();window.dispatchEvent(new Event('bunyan-device-approval-refresh'));}}>مراجعة الأجهزة<ChevronLeft size={16}/></button></aside>;
}
