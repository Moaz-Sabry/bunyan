'use client';
import {useEffect,useState} from 'react';
import {MonitorDown,Smartphone,X,ArrowUpRight} from 'lucide-react';
import Credit from './Credit';
type InstallEvent=Event & {prompt:()=>Promise<void>,userChoice:Promise<{outcome:string}>};
export default function InstallShortcut(){
 const [event,setEvent]=useState<InstallEvent|null>(null),[open,setOpen]=useState(false),[done,setDone]=useState(false);
 useEffect(()=>{const listener=(e:Event)=>{e.preventDefault();setEvent(e as InstallEvent)};window.addEventListener('beforeinstallprompt',listener);const installed=()=>setDone(true);window.addEventListener('appinstalled',installed);if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});return()=>{window.removeEventListener('beforeinstallprompt',listener);window.removeEventListener('appinstalled',installed)}},[]);
 async function install(){if(event){await event.prompt();const choice=await event.userChoice;if(choice.outcome==='accepted')setDone(true);setEvent(null)}else setOpen(true)}
 return <><button className="shortcut-button" onClick={install}><MonitorDown size={19}/>{done?'تم تثبيت الاختصار':'اختصار على جهازك'}<ArrowUpRight size={14}/></button>{open&&<div className="modal-backdrop"><section className="modal shortcut-modal" role="dialog" aria-modal="true" aria-labelledby="shortcut-title"><div className="modal-heading"><h2 id="shortcut-title">افتح بُنيان بضغطة واحدة</h2><button aria-label="إغلاق شرح الاختصار" onClick={()=>setOpen(false)}><X/></button></div><img src="/icons/icon-192-v4.png" width="76" height="76" alt="أيقونة بُنيان"/><p>خلّي للمشروع أيقونة على شاشة موبايلك أو سطح المكتب.</p><div className="shortcut-instruction"><Smartphone size={24}/><div><b>على الموبايل</b><p>من قائمة المتصفح أو زر المشاركة، اختار «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق» إن ظهر.</p></div></div><div className="shortcut-instruction"><MonitorDown size={24}/><div><b>على الكمبيوتر</b><p>افتح قائمة المتصفح واختار تثبيت التطبيق أو إنشاء اختصار، حسب الخيارات الموجودة عندك.</p></div></div><p className="form-hint">حساباتك بتحتاج اتصال بالإنترنت، وكلمة مرور المشروع هتفضل مطلوبة.</p><Credit/></section></div>}</>
}
