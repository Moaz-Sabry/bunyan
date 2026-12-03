'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Bell,Check,Fingerprint,Monitor,RefreshCw,Search,ShieldCheck,Smartphone,Tablet,Users,X} from 'lucide-react';

type Device={
 id:string;isCurrent?:boolean;device:string;browser:string;os:string;model:string;city?:string|null;country?:string|null;ip?:string|null;
 firstSeenAt:string;lastSeenAt:string;lastLoginAt:string|null;
 lastLoginMethod:'password'|'passkey'|null;
 passkeyStatus:'enabled'|'not_registered'|'unknown';
 pushStatus:'enabled'|'disabled'|'permission_denied'|'unknown';
 permission:string;permissionCheckedAt:string|null;
 approvalStatus:'pending'|'approved'|'rejected';approvalVersion:number;
 requestedAt:string|null;decidedAt:string|null;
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
const pendingApproval=(device:Device)=>device.approvalStatus==='pending'&&device.requestedAt!=null;
const approvalLabel=(device:Device)=>device.approvalStatus==='approved'?'جهاز معتمد':device.approvalStatus==='rejected'?'طلب مرفوض':pendingApproval(device)?'بانتظار الموافقة':device.approvalStatus==='pending'?'سجل جهاز سابق':'حالة الاعتماد غير مسجّلة';
function countryLabel(code:string){try{return new Intl.DisplayNames(['ar'],{type:'region'}).of(code)||code}catch{return code}}
function DeviceIcon({type}:{type:string}){return type==='هاتف'?<Smartphone size={19}/>:type==='جهاز لوحي'?<Tablet size={19}/>:<Monitor size={19}/>}

export default function AccountDevices(){
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(''),[query,setQuery]=useState('');
 const [deciding,setDeciding]=useState(''),[feedback,setFeedback]=useState<{error:boolean;message:string}|null>(null);
 const pending=useRef<AbortController|null>(null);
 const decision=useRef<AbortController|null>(null);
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
 useEffect(()=>{
  const refresh=()=>{void load()};
  void load();window.addEventListener('bunyan-device-approval-refresh',refresh);
  return()=>{pending.current?.abort();decision.current?.abort();window.removeEventListener('bunyan-device-approval-refresh',refresh)};
 },[load]);
 async function decide(device:Device,action:'approve'|'reject'|'revoke'){
  if(decision.current||(action==='revoke'?device.isCurrent||device.approvalStatus==='rejected':!pendingApproval(device)))return;
  if(action==='revoke'&&!window.confirm('حذف هذا الجهاز وسحب اعتماده؟ سيتم تسجيل خروجه ومنعه من الدخول.'))return;
  const controller=new AbortController();decision.current=controller;
  setDeciding(device.id);setFeedback(null);
  try{
   const response=await fetch('/api/devices',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:device.id,version:device.approvalVersion,action}),signal:controller.signal});
   const result=await response.json().catch(()=>({}));
   if(controller.signal.aborted)return;
   if(response.status===409){
    setFeedback({error:true,message:'تغيّرت حالة هذا الطلب. تم تحديث بيانات الأجهزة؛ راجع حالته الحالية.'});
    await load();window.dispatchEvent(new Event('bunyan-device-approval-change'));return;
   }
   if(!response.ok)throw Error(result.error||'تعذر حفظ قرار الجهاز. حاول مرة أخرى.');
   setFeedback({error:false,message:action==='approve'?'تمت الموافقة على الجهاز.':action==='revoke'?'تم حذف الجهاز وسحب اعتماده.':'تم رفض طلب الجهاز وإزالته من القائمة.'});
   await load();window.dispatchEvent(new Event('bunyan-device-approval-change'));
  }catch(cause){if(!controller.signal.aborted)setFeedback({error:true,message:cause instanceof Error?cause.message:'تعذر حفظ قرار الجهاز.'});}
  finally{if(decision.current===controller)decision.current=null;if(!controller.signal.aborted)setDeciding('');}
 }
 const visibleAccounts=(snapshot?.accounts||[]).map(account=>({...account,devices:account.devices.filter(device=>device.approvalStatus!=='rejected')}));
 const search=query.trim().toLocaleLowerCase(),accounts=visibleAccounts.filter(account=>[account.name,account.username||''].some(value=>value.toLocaleLowerCase().includes(search)));
 return <section className="panel account-devices" aria-labelledby="account-devices-title">
  <div className="panel-heading account-devices-heading"><div><h2 id="account-devices-title"><Monitor size={21}/> أجهزة الحساب</h2><p>الدخول وبصمة الجهاز والإشعارات، حسب آخر بيانات مسجّلة.</p></div><button type="button" className="secondary" disabled={busy} onClick={()=>void load()} aria-label="تحديث أجهزة الحسابات"><RefreshCw size={17}/><span>تحديث</span></button></div>
  <div className="account-devices-tools"><label className="account-devices-search"><Search size={18}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="ابحث باسم الحساب أو اسم الدخول…" aria-label="البحث في حسابات الأجهزة"/></label>{snapshot&&<small>آخر قراءة: <time dateTime={snapshot.generatedAt}>{dateTime(snapshot.generatedAt)}</time></small>}</div>
  <p className="account-devices-help">«آخر ظهور مسجّل» يوضّح آخر تواصل مع التطبيق، ولا يعني أن الشخص متصل الآن. بيانات الجهاز يتيحها المتصفح، وقد يتزامن مفتاح الدخول بين أكثر من جهاز.</p>
  {error&&<div className="account-devices-error" role="alert"><p>{error}</p>{snapshot&&<small>البيانات المعروضة من آخر قراءة ناجحة.</small>}<button type="button" className="text-button" disabled={busy} onClick={()=>void load()}>إعادة المحاولة</button></div>}
  {feedback&&<p className={'device-decision-feedback'+(feedback.error?' is-error':'')} role={feedback.error?'alert':'status'}>{feedback.message}</p>}
  {snapshot?.truncated&&<p className="device-history-note" role="status">عدد السجلات كبير؛ هذه قراءة محدودة وقد لا تشمل كل الأجهزة القديمة.</p>}
  {busy&&<p className="account-devices-loading" role="status">{snapshot?'جاري تحديث الأجهزة…':'جاري تحميل أجهزة الحسابات…'}</p>}
  {!busy&&!error&&!accounts.length&&<div className="account-devices-empty"><Users size={25}/><h3>{search?'لا توجد حسابات مطابقة':'لا توجد بيانات أجهزة بعد'}</h3><p>{search?'غيّر الاسم لعرض حسابات أخرى.':'تظهر الأجهزة عند فتح أصحاب الحسابات للتطبيق بعد هذا التحديث.'}</p></div>}
  <div className="account-devices-accounts">{accounts.map(account=><article className="device-account" key={account.id}>
   <div className="device-account-heading"><div><h3>{account.name}</h3>{account.username&&<small>اسم الدخول: <bdi>{account.username}</bdi></small>}</div><span className={'device-account-state '+(account.active?'':'is-stopped')}>{account.active?'حساب نشط':'حساب غير نشط'}</span></div>
   <div className="device-account-summary"><span><Monitor size={15}/>{account.devices.length.toLocaleString('ar-EG')} أجهزة مسجّلة</span><span><Fingerprint size={15}/>{account.passkeyCount.toLocaleString('ar-EG')} طرق دخول بالبصمة</span></div>
   {(account.unlinkedPasskeys>0||account.unlinkedPushSubscriptions>0)&&<p className="device-history-note">تسجيلات أقدم لا يمكن نسبتها إلى جهاز محدد:{account.unlinkedPasskeys>0&&<span> {account.unlinkedPasskeys.toLocaleString('ar-EG')} بصمة</span>}{account.unlinkedPasskeys>0&&account.unlinkedPushSubscriptions>0?'،':''}{account.unlinkedPushSubscriptions>0&&<span> {account.unlinkedPushSubscriptions.toLocaleString('ar-EG')} اشتراك إشعارات</span>}. تظهر تفاصيل الجهاز عند فتح التطبيق ومزامنته.</p>}
   {!account.devices.length?<p className="device-account-empty">لا توجد أجهزة معروضة لهذا الحساب.</p>:<div className="account-device-list">{account.devices.map((device,index)=><section className={'account-device'+(pendingApproval(device)?' is-pending':'')} key={device.id} aria-label={'جهاز '+(index+1)+' لحساب '+account.name} aria-busy={deciding===device.id}>
    <div className="account-device-heading"><span className="account-device-icon"><DeviceIcon type={device.device}/></span><div><h4>{known(device.device)?device.device:'جهاز غير محدد'} <small>#{index+1}</small></h4><p>{[device.browser,device.os].filter(known).join(' · ')||'المتصفح والنظام غير مسجّلين'}</p>{known(device.model)&&<small className="account-device-model">الطراز المبلّغ: <bdi>{device.model}</bdi></small>}</div></div>
    <p className={'device-approval-state is-'+(device.approvalStatus==='pending'&&!pendingApproval(device)?'historical':device.approvalStatus)}><ShieldCheck size={15}/>{approvalLabel(device)}</p>
    {pendingApproval(device)&&<div className="device-approval-request"><p>طلب دخول لحساب <strong>{account.name}</strong> من هذا المتصفح.</p><div className="device-approval-actions"><button type="button" className="primary" disabled={busy||!!deciding} onClick={()=>void decide(device,'approve')} aria-label={'الموافقة على جهاز '+account.name+' '+device.browser}><Check size={16}/>{deciding===device.id?'جاري الحفظ…':'الموافقة'}</button><button type="button" className="secondary" disabled={busy||!!deciding} onClick={()=>void decide(device,'reject')} aria-label={'رفض جهاز '+account.name+' '+device.browser}><X size={16}/>رفض الطلب</button></div></div>}
    {device.isCurrent?<p className="device-history-note">جهازك الحالي</p>:<button type="button" className="secondary" disabled={busy||!!deciding} onClick={()=>void decide(device,'revoke')} aria-label={'حذف جهاز '+account.name+' '+device.browser}>حذف الجهاز</button>}
    <div className="account-device-badges"><span className={'device-feature-state '+(device.passkeyStatus==='enabled'?'is-enabled':'')}><Fingerprint size={15}/><b>بصمة الجهاز:</b> {passkeyLabel(device.passkeyStatus)}</span><span className={'device-feature-state '+(device.pushStatus==='enabled'?'is-enabled':device.pushStatus==='permission_denied'?'is-blocked':'')}><Bell size={15}/><b>الإشعارات:</b> {pushLabel(device.pushStatus)}</span></div>
    <dl className="account-device-facts"><div><dt>بلد الاتصال</dt><dd>{device.country?countryLabel(device.country):'غير متاح'}</dd></div><div><dt>المدينة التقريبية</dt><dd>{device.city||'غير متاحة'}</dd></div><div><dt>عنوان الشبكة</dt><dd><bdi dir="ltr">{device.ip||'غير متاح'}</bdi></dd></div><div><dt>آخر دخول</dt><dd>{device.lastLoginAt?<time dateTime={device.lastLoginAt}>{dateTime(device.lastLoginAt)}</time>:'لم يُسجّل دخول جديد بعد'}</dd></div><div><dt>طريقة آخر دخول</dt><dd>{method(device.lastLoginMethod)}</dd></div><div><dt>آخر ظهور مسجّل</dt><dd><time dateTime={device.lastSeenAt}>{dateTime(device.lastSeenAt)}</time></dd></div><div><dt>آخر مزامنة لإذن الإشعارات</dt><dd>{device.permissionCheckedAt?<time dateTime={device.permissionCheckedAt}>{dateTime(device.permissionCheckedAt)}</time>:'غير مسجّلة'}</dd></div>{device.requestedAt&&<div><dt>تاريخ طلب الدخول</dt><dd><time dateTime={device.requestedAt}>{dateTime(device.requestedAt)}</time></dd></div>}{device.decidedAt&&<div><dt>تاريخ قرار الإدارة</dt><dd><time dateTime={device.decidedAt}>{dateTime(device.decidedAt)}</time></dd></div>}</dl>
   </section>)}</div>}
  </article>)}</div>
  <p className="account-devices-footnote">معلومات الاتصال تقريبية وقد تتغير، وتظهر عند تواصل الجهاز التالي مع التطبيق. الحالة تخص متصفحًا وحسابًا، وليست إثباتًا لهوية جهاز مادي. البصمة والوجه يظلان على الجهاز، ولا تصل بياناتهما إلى الإدارة.</p>
 </section>;
}
