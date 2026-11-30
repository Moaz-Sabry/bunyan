'use client';
import {useEffect,useState} from 'react';
import {Fingerprint,Trash2} from 'lucide-react';
import {startRegistration} from '@simplewebauthn/browser';
import {usePasskeySupport} from '../lib/use-passkey-support';
type Item={id:string,createdAt:string};
export default function PasskeySettings(){
 const supported=usePasskeySupport();
 const [items,setItems]=useState<Item[]>([]),[password,setPassword]=useState(''),[editing,setEditing]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState('');
 async function load(){try{const r=await fetch('/api/passkeys',{cache:'no-store'});if(!r.ok)throw Error();setItems((await r.json()).items)}catch{setError('تعذر تحميل طرق الدخول. افتح الملف الشخصي مرة أخرى.')}}
 useEffect(()=>{const controller=new AbortController();void fetch('/api/passkeys',{cache:'no-store',signal:controller.signal}).then(async r=>{if(!r.ok)throw Error();return r.json()}).then(v=>setItems(v.items)).catch(()=>{if(!controller.signal.aborted)setError('تعذر تحميل طرق الدخول. افتح الملف الشخصي مرة أخرى.')});return()=>controller.abort()},[]);
 async function add(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');setSaved('');try{
  const r=await fetch('/api/passkeys',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'register-options',password})}),data=await r.json();setPassword('');if(!r.ok)throw Error(data.error);
  const response=await startRegistration({optionsJSON:data.options});
  const verify=await fetch('/api/passkeys',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'register-verify',response})}),result=await verify.json();if(!verify.ok)throw Error(result.error);
  setEditing(false);setSaved('تم التفعيل. المرة الجاية اضغط «الدخول ببصمة الجهاز».');await load();
 }catch(e){setPassword('');setError(e instanceof Error&&e.name==='NotAllowedError'?'لم يكتمل تأكيد الجهاز. تقدر تحاول تاني.':e instanceof Error&&/[؀-ۿ]/u.test(e.message)?e.message:'تعذر تفعيل بصمة الجهاز. تأكد من وجود قفل شاشة ثم حاول مرة أخرى.')}finally{setBusy(false)}}
 async function remove(id:string){setBusy(true);setError('');setSaved('');try{const r=await fetch('/api/passkeys',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})});if(!r.ok)throw Error();await load();setSaved('تم إلغاء طريقة الدخول من حسابك.')}catch{setError('تعذر إلغاء طريقة الدخول. حاول مرة أخرى.')}finally{setBusy(false)}}
 return <section className="passkey-settings"><h3><Fingerprint size={20}/> بصمة الجهاز</h3><p>فعّلها مرة واحدة، وبعدها ادخل ببصمتك أو وجهك. جهازك قد يطلب رمز قفل الشاشة للتأكيد.</p>{!supported?<p className="form-hint">استخدم متصفحًا حديثًا على جهاز يدعم قفل الشاشة لتفعيلها.</p>:<>{items.map((item,i)=><div className="passkey-device" key={item.id}><span>طريقة دخول محفوظة {i+1}</span><button className="secondary" type="button" aria-label={'إلغاء طريقة الدخول '+(i+1)} disabled={busy} onClick={()=>void remove(item.id)}><Trash2 size={16}/>إلغاء</button></div>)}{editing?<form className="profile-edit" onSubmit={add}><label>كلمة المرور الحالية للتأكيد<input required type="password" autoComplete="current-password" maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/></label><div className="modal-footer"><button className="primary" disabled={busy}>{busy?'اتبع تعليمات جهازك…':'تفعيل على هذا الجهاز'}</button><button className="secondary" type="button" disabled={busy} onClick={()=>{setEditing(false);setPassword('')}}>إلغاء</button></div></form>:<button type="button" className="secondary" disabled={busy} onClick={()=>{setEditing(true);setError('');setSaved('')}}><Fingerprint size={18}/>{items.length?'إضافة جهاز':'تفعيل بصمة هذا الجهاز'}</button>}</>}{error&&<p className="gate-error" role="alert">{error}</p>}{saved&&<p className="success-note" role="status">{saved}</p>}<small>البصمة والوجه يفضلوا محفوظين في جهازك. كلمة السر تظل متاحة للدخول.</small></section>;
}
