'use client';
import {useAppLayerBack} from '../lib/use-app-navigation';
import {useState} from 'react';
import {CheckCircle2,History,X} from 'lucide-react';
import {Entry,entryReference,formatMoney,paymentExpenses,fundingDescription} from '../lib/accounts';
import EntryDate from './EntryDate';
import ReviewStatus from './ReviewStatus';
import EntryAttachments from './EntryAttachments';
import Credit from './Credit';
export default function ReviewEntry({entry,data,onClose,onSaved}:{entry:Entry,data:Entry[],onClose:()=>void,onSaved:()=>void}){
 useAppLayerBack(onClose);
 const [confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');const reviewed=entry.reviewStatus==='reviewed';const source=data.find(e=>e.id===entry.paymentId),isPayment=['income','opening'].includes(entry.type),allocated=isPayment?paymentExpenses(data,entry.id).reduce((n,e)=>n+e.amount,0):0;
 async function review(){setBusy(true);setError('');try{const r=await fetch('/api/entries/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:entry.id,version:entry.version||0,reviewed:!reviewed,confirmed:true})});const v=await r.json() as {error?:string};if(!r.ok)throw Error(v.error);onSaved();onClose()}catch(e){setError(e instanceof Error?e.message:'تعذر حفظ المراجعة')}finally{setBusy(false)}}
 return <div className="modal-backdrop"><section className="modal review-entry-modal" role="dialog" aria-modal="true" aria-labelledby="review-entry-title"><div className="modal-heading"><div><small>{entryReference(entry)}</small><h2 id="review-entry-title">مراجعة العملية</h2></div><button disabled={busy} aria-label="إغلاق المراجعة" onClick={onClose}><X/></button></div><ReviewStatus entry={entry}/><h3>{entry.description}</h3><p className="review-entry-amount">{formatMoney(entry.amount)} ج.م</p><p><EntryDate entry={entry}/> · {entry.party} · {entry.method}</p><p>البند: {entry.category} · المستند: {entry.ref||'غير مسجّل'}</p>{entry.type==='expense'&&<p>مصدر الصرف: {fundingDescription(entry,data)}</p>}{isPayment&&<p>المصروف من الدفعة: {formatMoney(allocated)} ج.م · المتبقي: {formatMoney(entry.amount-allocated)} ج.م</p>}<label className="review-confirm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>{reviewed?'أريد إعادة فتح المراجعة لهذه العملية.':'راجعت المبلغ والبيان والجهة ومصدر الصرف.'}</span></label>{error&&<p role="alert" className="gate-error">{error}</p>}<button className="primary" disabled={!confirmed||busy} onClick={review}><CheckCircle2 size={18}/>{busy?'جاري الحفظ…':reviewed?'إعادة فتح المراجعة':'تأكيد المراجعة'}</button><p className="form-hint">تعديل المالك أو أي مستخدم يعيد العملية إلى «قيد المراجعة». تعديل الإدارة تتم مراجعته تلقائيًا.</p><Credit/></section></div>
}
