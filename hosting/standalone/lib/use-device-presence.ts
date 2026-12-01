'use client';
import {useEffect} from 'react';

type Permission='granted'|'denied'|'default'|'unsupported';
const inFlight=new Map<string,Promise<void>>();
const lastReport=new Map<string,{permission:Permission,at:number}>();
function permission():Permission{
 if(!('Notification' in window)||!('serviceWorker' in navigator)||!('PushManager' in window))return 'unsupported';
 return Notification.permission;
}
export function reportDeviceStatus(userId:string){
 if(typeof window==='undefined'||!userId||document.visibilityState==='hidden')return Promise.resolve();
 const current=permission(),last=lastReport.get(userId),pending=inFlight.get(userId);
 if(pending)return pending;
 if(last&&last.permission===current&&Date.now()-last.at<60000)return Promise.resolve();
 const request=(async()=>{
  try{
   const response=await fetch('/api/devices/current',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({permission:current}),cache:'no-store'});
   if(response.ok)lastReport.set(userId,{permission:current,at:Date.now()});
  }catch{/* Status reporting must never interrupt access to the application. */}
  finally{inFlight.delete(userId)}
 })();
 inFlight.set(userId,request);
 return request;
}
export function useDevicePresence(userId:string|null){
 useEffect(()=>{
  if(!userId)return;
  let active=true,permissionStatus:PermissionStatus|undefined;
  const update=()=>{if(active)void reportDeviceStatus(userId)};
  update();
  const timer=window.setInterval(update,120000);
  window.addEventListener('focus',update);
  document.addEventListener('visibilitychange',update);
  if(navigator.permissions?.query)void navigator.permissions.query({name:'notifications'}).then(status=>{
   if(!active)return;
   permissionStatus=status;
   status.addEventListener('change',update);
  }).catch(()=>{});
  return()=>{
   active=false;window.clearInterval(timer);
   window.removeEventListener('focus',update);
   document.removeEventListener('visibilitychange',update);
   permissionStatus?.removeEventListener('change',update);
  };
 },[userId]);
}
