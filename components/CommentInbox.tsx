'use client';
import {useEffect,useState} from 'react';
import {RefreshCw,MessageCircle} from 'lucide-react';
import type {EntryComment} from '../lib/project-planning';
import type {Entry} from '../lib/accounts';
export default function CommentInbox({data,onOpen}:{data:Entry[],onOpen:(e:Entry)=>void}){
 const [rows,setRows]=useState<EntryComment[]>([]),[error,setError]=useState(''),[ready,setReady]=useState(false);
 async function load(){try{const r=await fetch('/api/comments');const v=await r.json() as EntryComment[]&{error?:string};if(!r.ok)throw Error(v.error);setRows(v);setReady(true);setError('')}catch(e){setError(e instanceof Error?e.message:'تعذر تحميل الاستفسارات')}}
 useEffect(()=>{void load();const timer=setInterval(()=>{if(document.visibilityState==='visible')void load()},30000);return()=>clearInterval(timer)},[]);
 return <section className="panel comment-inbox"><div className="panel-heading"><div><h2><MessageCircle size={21}/> الاستفسارات والردود</h2><p>آخر 100 رسالة. اضغط الرسالة لفتح العملية ومراجعة الحوار كاملًا.</p></div><button className="secondary" onClick={()=>void load()} aria-label="تحديث الرسائل"><RefreshCw size={17}/></button></div>{error&&<p role="alert" className="gate-error">{error}</p>}{!ready&&!error&&<p className="client-empty">جاري تحميل الرسائل…</p>}{ready&&!rows.length&&<p className="client-empty">لا توجد رسائل حتى الآن. افتح أي عملية لإضافة استفسار أو ملاحظة.</p>}<div className="inbox-list">{rows.map(m=>{const e=data.find(e=>e.id===m.entryId);return <button key={m.id} className="inbox-message" disabled={!e} onClick={()=>e&&onOpen(e)}><span><b>{m.authorName}</b><time>{new Date(m.createdAt).toLocaleString('ar-EG',{timeZone:'Africa/Cairo',dateStyle:'short',timeStyle:'short'})}</time></span><strong>{e?.description||'عملية غير متاحة'}</strong><p>{m.body}</p><small>افتح العملية لعرض الحوار والرد</small></button>})}</div></section>
}
