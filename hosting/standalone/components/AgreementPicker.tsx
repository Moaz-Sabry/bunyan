'use client';
import {useState,useEffect} from 'react';
import type {Entry} from '../lib/accounts';
import type {Agreement} from '../lib/project-planning';
import {categoryFor} from '../lib/categories';
export default function AgreementPicker({entry,onChange}:{entry:Entry,onChange:(value:Entry)=>void}){
 const [agreements,setAgreements]=useState<Agreement[]>([]),[error,setError]=useState('');
 useEffect(()=>{let alive=true;fetch('/api/planning').then(async r=>{if(!r.ok)throw Error();return r.json() as Promise<{agreements:Agreement[]}>}).then(v=>{if(alive)setAgreements(v.agreements)}).catch(()=>{if(alive)setError('تعذر تحميل اتفاقات المقاولين. حدّث الصفحة قبل اختيار اتفاق.')});return()=>{alive=false}},[]);
 return <div className="payment-source"><label>اتفاق المقاول / الجهة <small>(اختياري)</small><select value={entry.agreementId||''} onChange={e=>{const a=agreements.find(x=>x.id===e.target.value);onChange(a?{...entry,agreementId:a.id,party:a.party,category:categoryFor(a.workItem,a.kind)}:{...entry,agreementId:null})}}><option value="">غير مرتبط باتفاق</option>{entry.agreementId&&!agreements.some(a=>a.id===entry.agreementId)&&<option value={entry.agreementId}>الاتفاق الحالي</option>}{agreements.map(a=><option key={a.id} value={a.id}>{a.party} · {a.workItem} · {a.kind}</option>)}</select></label><p>اختيار الاتفاق يملأ الجهة والبند والتصنيف تلقائيًا. يظهر هذا المصروف في كشف حساب الاتفاق.</p>{error&&<p role="alert">{error}</p>}</div>
}
