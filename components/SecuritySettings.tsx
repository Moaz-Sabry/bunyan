'use client';
import {useAppLayerBack} from '../lib/use-app-navigation';
import {useId,useState} from 'react';
import {LockKeyhole,X,Check} from 'lucide-react';
import Credit from './Credit';
type Props={embedded:true,onClose?:()=>void}|{embedded?:false,onClose:()=>void};
export default function SecuritySettings({onClose,embedded=false}:Props){
 useAppLayerBack(()=>onClose?.(),!embedded);
 const titleId=useId();
 const [current,setCurrent]=useState(''),[next,setNext]=useState(''),[again,setAgain]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function submit(e:React.FormEvent){e.preventDefault();if(next!==again){setMessage('كلمتا المرور الجديدتان غير متطابقتين.');return}setBusy(true);try{const r=await fetch('/api/project/access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'change',password:current,newPassword:next})});const v=await r.json() as {error?:string};if(!r.ok)throw Error(v.error);setCurrent('');setNext('');setAgain('');setMessage('تم تغيير كلمة المرور بنجاح. الجلسات الأخرى اتقفلت.')}catch(e){setMessage(e instanceof Error?e.message:'تعذر تغيير كلمة المرور')}finally{setBusy(false)}}
 const content=<><div className={embedded?'administration-security-heading':'modal-heading'}><h2 id={titleId}><LockKeyhole size={20}/> أمان المشروع</h2>{!embedded&&<button aria-label="إغلاق إعدادات الأمان" onClick={onClose}><X/></button>}</div>{!embedded&&<p className="form-hint">كلمة المرور تحمي الوصول لحسابات المشروع، وتقدر تغيّرها من هنا.</p>}<form onSubmit={submit}><label>كلمة المرور الحالية<input required type="password" autoComplete="current-password" value={current} onChange={e=>setCurrent(e.target.value)}/></label><label>كلمة المرور الجديدة<input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={next} onChange={e=>setNext(e.target.value)}/></label><label>تأكيد كلمة المرور الجديدة<input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={again} onChange={e=>setAgain(e.target.value)}/></label>{message&&<p className="form-hint" role="status">{message}</p>}<button className="primary" disabled={busy} type="submit"><Check size={17}/>{busy?'جاري الحفظ…':'تغيير كلمة المرور'}</button></form>{!embedded&&<div className="modal-credit"><Credit/></div>}</>;
 return embedded?<section className="panel administration-security" aria-labelledby={titleId}>{content}</section>:<div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>{content}</section></div>;
}
