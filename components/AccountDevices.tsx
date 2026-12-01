'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Bell,Fingerprint,Monitor,RefreshCw,Search,Smartphone,Tablet,Users} from 'lucide-react';

type Device={
 id:string;device:string;browser:string;os:string;model:string;
 firstSeenAt:string;lastSeenAt:string;lastLoginAt:string|null;
 lastLoginMethod:'password'|'passkey'|null;
 passkeyStatus:'enabled'|'not_registered'|'unknown';
 pushStatus:'enabled'|'disabled'|'permission_denied'|'unknown';
 permission:string;permissionCheckedAt:string|null;
};
type Account={id:string;name:string;username?:string;active:boolean;passkeyCount:number;unlinkedPasskeys:number;unlinkedPushSubscriptions:number;devices:Device[]};
type Snapshot={accounts:Account[];generatedAt:string;truncated?:boolean};
const dateTime=(value:string|null|undefined)=>{
 if(!value)return 'غير مسجّل';
 const d=new Date(value);
 return Number.isNaN(d.getTime())?'غير مسجّل':d.toLocaleString('en-GB',{timeZone:'Africa/Cairo',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
};
const method=(value:Device['lastLoginMethod'])=>value==='password'?'كلمة المرور':value==='passkey'?'بصمة الجهاز':'غير مسجّلة';
const passkeyLabel=(value:Device['passkeyStatus'])=>value==='enabled'?'مفعّلة':value==='not_registered'?'غير مسجّلة':'غير معروف';
const pushLabel=(value:Device['pushStatus'])=>value==='enabled'?'مفعّلة':value==='permission_denied'?'ممنوعة من المتصفح':value==='disabled'?'غير مفعّلة':'غير معروف';
const known=(value:string|undefined)=>!!value&&value!=='غير متاح';
function DeviceIcon({type}:{type:string}){return type==='هاتف'?<Smartphone size={19}/>:type==='جهاز لوحي'?<Tablet size={19}/>:<Monitor size={19}/>}

export default function AccountDevices(){
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(''),[query,setQuery]=useState('');
 const pending=useRef<AbortController|null>(null);
 const load=useCallback(async()=>{
  pending.current?.abort();
  const controller=new AbortController();pending.current=controller;
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/devices',{cache:'no-store',signal:controller.signal}),data=await response.json();
   if(!response.ok)throw Error(data.error||'تعذر تحميل أجهزة الحسابات.');
   if(!Array.isArray(data.accounts))throw Error('تعذر قراءة بيانات الأجهزة.');
   if(!controller.signal.aborted)setSnapshot(data);
  }catch(cause){if(!controller.signal.aborted)setError(cause instanceof Error?cause.message:'تعذر تحميل أجهزة الحسابات.');}
  finally{if(!controller.signal.aborted)setBusy(false);}
 },[]);
 useEffect(()=>{void load();return()=>pending.current?.abort();},[load]);
 const search=query.trim().toLocaleLowerCase(),accounts=(snapshot?.accounts||[]).filter(account=>[account.name,account.username||''].some(value=>value.toLocaleLowerCase().includes(search)));
 return <section className="panel account-devices" aria-labelledby="account-devices-title">
  <div className="panel-heading account-devices-heading"><div><h2 id="account-devices-title"><Monitor size={21}/> أجهزة الحساب</h2><p>الدخول وبصمة الجهاز والإشعارات، حسب آخر بيانات مسجّلة.</p></div><button type="button" className="secondary" disabled={busy} onClick={()=>void load()} aria-label="تحديث أجهزة الحسابات"><RefreshCw size={17}/><span>تحديث</span></button></div>
  <div className="account-devices-tools"><label className="account-devices-search"><Search size={18}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="ابحث باسم الحساب أو اسم الدخول…" aria-label="البحث في حسابات الأجهزة"/></label>{snapshot&&<small>آخر قراءة: <time dateTime={snapshot.generatedAt}>{dateTime(snapshot.generatedAt)}</time></small>}</div>
  <p className="account-devices-help">«آخر ظهور مسجّل» يوضّح آخر تواصل مع التطبيق، ولا يعني أن الشخص متصل الآن. بيانات الجهاز يتيحها المتصفح، وقد يتزامن مفتاح الدخول بين أكثر من جهاز.</p>
  {error&&<div className="account-devices-error" role="alert"><p>{error}</p>{snapshot&&<small>البيانات المعروضة من آخر قراءة ناجحة.</small>}<button type="button" className="text-button" disabled={busy} onClick={()=>void load()}>إعادة المحاولة</button></div>}
  {snapshot?.truncated&&<p className="device-history-note" role="status">عدد السجلات كبير؛ هذه قراءة محدودة وقد لا تشمل كل الأجهزة القديمة.</p>}
  {busy&&<p className="account-devices-loading" role="status">{snapshot?'جاري تحديث الأجهزة…':'جاري تحميل أجهزة الحسابات…'}</p>}
  {!busy&&!error&&!accounts.length&&<div className="account-devices-empty"><Users size={25}/><h3>{search?'لا توجد حسابات مطابقة':'لا توجد بيانات أجهزة بعد'}</h3><p>{search?'غيّر الاسم لعرض حسابات أخرى.':'تظهر الأجهزة عند فتح أصحاب الحسابات للتطبيق بعد هذا التحديث.'}</p></div>}
  <div className="account-devices-accounts">{accounts.map(account=><article className="device-account" key={account.id}>
   <div className="device-account-heading"><div><h3>{account.name}</h3>{account.username&&<small>اسم الدخول: <bdi>{account.username}</bdi></small>}</div><span className={'device-account-state '+(account.active?'':'is-stopped')}>{account.active?'حساب نشط':'حساب غير نشط'}</span></div>
   <div className="device-account-summary"><span><Monitor size={15}/>{account.devices.length.toLocaleString('ar-EG')} أجهزة مسجّلة</span><span><Fingerprint size={15}/>{account.passkeyCount.toLocaleString('ar-EG')} طرق دخول بالبصمة</span></div>
   {(account.unlinkedPasskeys>0||account.unlinkedPushSubscriptions>0)&&<p className="device-history-note">تسجيلات أقدم لا يمكن نسبتها إلى جهاز محدد:{account.unlinkedPasskeys>0&&<span> {account.unlinkedPasskeys.toLocaleString('ar-EG')} بصمة</span>}{account.unlinkedPasskeys>0&&account.unlinkedPushSubscriptions>0?'،':''}{account.unlinkedPushSubscriptions>0&&<span> {account.unlinkedPushSubscriptions.toLocaleString('ar-EG')} اشتراك إشعارات</span>}. تظهر تفاصيل الجهاز عند فتح التطبيق ومزامنته.</p>}
   {!account.devices.length?<p className="device-account-empty">لم تُسجّل بيانات جهاز لهذا الحساب بعد. هذه الحالة لا تعني أنه لم يدخل من قبل.</p>:<div className="account-device-list">{account.devices.map((device,index)=><section className="account-device" key={device.id} aria-label={'جهاز '+(index+1)+' لحساب '+account.name}>
    <div className="account-device-heading"><span className="account-device-icon"><DeviceIcon type={device.device}/></span><div><h4>{known(device.device)?device.device:'جهاز غير محدد'} <small>#{index+1}</small></h4><p>{[device.browser,device.os].filter(known).join(' · ')||'المتصفح والنظام غير مسجّلين'}</p>{known(device.model)&&<small className="account-device-model">الطراز المبلّغ: <bdi>{device.model}</bdi></small>}</div></div>
    <div className="account-device-badges"><span className={'device-feature-state '+(device.passkeyStatus==='enabled'?'is-enabled':'')}><Fingerprint size={15}/><b>بصمة الجهاز:</b> {passkeyLabel(device.passkeyStatus)}</span><span className={'device-feature-state '+(device.pushStatus==='enabled'?'is-enabled':device.pushStatus==='permission_denied'?'is-blocked':'')}><Bell size={15}/><b>الإشعارات:</b> {pushLabel(device.pushStatus)}</span></div>
    <dl className="account-device-facts"><div><dt>آخر دخول</dt><dd>{device.lastLoginAt?<time dateTime={device.lastLoginAt}>{dateTime(device.lastLoginAt)}</time>:'لم يُسجّل دخول جديد بعد'}</dd></div><div><dt>طريقة آخر دخول</dt><dd>{method(device.lastLoginMethod)}</dd></div><div><dt>آخر ظهور مسجّل</dt><dd><time dateTime={device.lastSeenAt}>{dateTime(device.lastSeenAt)}</time></dd></div><div><dt>آخر مزامنة لإذن الإشعارات</dt><dd>{device.permissionCheckedAt?<time dateTime={device.permissionCheckedAt}>{dateTime(device.permissionCheckedAt)}</time>:'غير مسجّلة'}</dd></div></dl>
   </section>)}</div>}
  </article>)}</div>
  <p className="account-devices-footnote">الحالة تخص متصفحًا وحسابًا، وليست إثباتًا لهوية جهاز مادي. البصمة والوجه يظلان على الجهاز، ولا تصل بياناتهما إلى الإدارة.</p>
 </section>;
}
