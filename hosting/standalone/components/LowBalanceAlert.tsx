'use client';
import {useEffect,useState} from 'react';
import {Bell,BellRing,AlertTriangle} from 'lucide-react';
import {formatMoney as money} from '../lib/accounts';
import {isLowBalance} from '../lib/balance-alert';
const key='bunyan-low-balance-notified';
export default function LowBalanceAlert({balance,ready}:{balance:number,ready:boolean}){
 const [permission,setPermission]=useState<NotificationPermission|'unsupported'>('default'),[message,setMessage]=useState('');
 useEffect(()=>{setPermission('Notification' in window?Notification.permission:'unsupported')},[]);
 useEffect(()=>{
 if(!ready)return;
 if(!isLowBalance(balance)){try{localStorage.removeItem(key)}catch{}return}
 if(permission!=='granted')return;
 let cancelled=false;
 async function notify(){
 try{if(localStorage.getItem(key)==='1')return}catch{}
 const title='تنبيه رصيد أعمال برج العاصمة';
 const options={body:`الرصيد الحالي ${money(balance)} ج.م، أقل من ٥٠٠٠ جنيه.`,icon:'/icons/icon-192-v4.png',tag:'bunyan-low-balance'};
 try{const registration='serviceWorker' in navigator?await navigator.serviceWorker.getRegistration():undefined;if(cancelled)return;if(registration)await registration.showNotification(title,options);else new Notification(title,options);try{localStorage.setItem(key,'1')}catch{}}catch{}
 }
 notify();return()=>{cancelled=true};
 },[balance,ready,permission]);
 async function enable(){try{if(!('Notification' in window)){setMessage('التنبيه الأحمر داخل الصفحة يعمل تلقائيًا.');return}const result=await Notification.requestPermission();setPermission(result);setMessage(result==='granted'?'تم تفعيل إشعار المتصفح أثناء فتح الموقع.':result==='denied'?'التنبيه داخل الصفحة يظل ظاهرًا.':'التنبيه داخل الصفحة يعمل تلقائيًا.')}catch{setMessage('التنبيه داخل الصفحة يعمل تلقائيًا.')}}
 if(!ready)return null;
 return <div className="balance-alert-area">{isLowBalance(balance)&&<div className="low-balance-alert" role="alert"><span><AlertTriangle size={25}/></span><div><strong>تنبيه: الرصيد أقل من ٥٠٠٠ جنيه</strong><p>المتبقي حاليًا <b>{money(balance)} ج.م</b></p></div><BellRing size={22}/></div>}{permission!=='granted'&&permission!=='unsupported'&&<button className="balance-notify-button" onClick={enable}><Bell size={15}/> تفعيل إشعار المتصفح <small>أثناء فتح الموقع</small></button>}{message&&<p className="balance-notify-message" role="status">{message}</p>}</div>
}
