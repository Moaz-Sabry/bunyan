'use client';
import {useAppLayerBack} from '../lib/use-app-navigation';
import ReviewStatus from './ReviewStatus';
import EntryWhatsAppLink from './EntryWhatsAppLink';
import EntryDate from './EntryDate';
import MovementBalance from './MovementBalance';
import {useEffect,useRef} from 'react';
import {X,Pencil,Trash2} from 'lucide-react';
import {type Entry,entryReference,formatMoney as money,paymentExpenses,paymentSettlements,fundingDescription} from '../lib/accounts';
import {workOf,kindOf} from '../lib/categories';
const labels:Record<string,string>={income:'دفعة واردة',opening:'رصيد افتتاحي',expense:'مصروف',due:'مستحق غير مدفوع',settlement:'تسويات'};
export default function EntryDetails({entry,data,onClose,onEdit,onDelete,onReview}:{entry:Entry,data:Entry[],onClose:()=>void,onEdit?:(entry:Entry)=>void,onReview?:(entry:Entry)=>void,onDelete?:(entry:Entry)=>void}){
 useAppLayerBack(onClose);
 const dialog=useRef<HTMLDialogElement>(null),isPayment=['income','opening'].includes(entry.type),allocated=isPayment?paymentExpenses(data,entry.id).reduce((n,e)=>n+e.amount,0):0,returned=isPayment?paymentSettlements(data,entry.id).reduce((n,e)=>n+e.amount,0):0;
 useEffect(()=>{const el=dialog.current;el?.showModal();return()=>{if(el?.open)el.close()}},[]);
 const title=isPayment?'تفاصيل الدفعة':entry.type==='expense'?'تفاصيل المصروف':entry.type==='settlement'?'تفاصيل التسوية':'تفاصيل المستحق';
 return <dialog ref={dialog} className={'owner-entry-dialog compact-detail-dialog detail-'+entry.type} aria-labelledby="owner-detail-title" onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget)onClose()}}><div className="owner-entry-content">
  <div className="modal-heading"><div><span className={'badge '+entry.type}>{labels[entry.type]}</span><h2 id="owner-detail-title">{title}</h2></div><button aria-label="إغلاق تفاصيل العملية" onClick={onClose}><X size={20}/></button></div>
  <div className="detail-meta"><small>{entryReference(entry)}</small><ReviewStatus entry={entry}/></div><h3 className="owner-detail-description">{entry.description}</h3><div className="owner-detail-amount">{money(entry.amount)} <small>ج.م</small></div><MovementBalance entry={entry} data={data}/>
  <dl className="owner-detail-facts"><div><dt>التاريخ</dt><dd><EntryDate entry={entry}/></dd></div><div><dt>الجهة</dt><dd>{entry.party}</dd></div><div><dt>وسيلة الدفع</dt><dd>{entry.method}</dd></div>{!isPayment&&<div><dt>بند الأعمال</dt><dd>{workOf(entry.category)}{entry.category.includes(' — ')&&<small className="detail-kind">{kindOf(entry.category)}</small>}</dd></div>}{entry.type==='expense'&&<div className="wide"><dt>مصدر الصرف</dt><dd>{fundingDescription(entry,data)}</dd></div>}{isPayment&&<><div><dt>المصروف من الدفعة</dt><dd>{money(allocated)} ج.م</dd></div><div><dt>التسويات</dt><dd>{money(returned)} ج.م</dd></div><div><dt>المتبقي من الدفعة</dt><dd>{money(entry.amount-allocated-returned)} ج.م</dd></div></>}<div className="wide"><dt>أُضيفت بواسطة</dt><dd>{entry.createdBy||'غير مسجّل للعمليات القديمة'}</dd></div></dl>
  {entry.type==='due'&&<p className="owner-detail-note">مستحق غير مدفوع، لا يدخل في إجمالي المصروف أو خصم الرصيد.</p>}{entry.type==='settlement'&&<p className="owner-detail-note">التسوية تُخصم من رصيد الخزنة وتُسجّل كإعادة من الدفعة، وليست مصروفًا.</p>}
  {(onEdit||onDelete||onReview)&&<div className="entry-detail-actions">{onReview&&<button className="primary" onClick={()=>onReview(entry)}>مراجعة العملية</button>}{onEdit&&<button className="secondary" onClick={()=>onEdit(entry)}><Pencil size={16}/> تعديل</button>}{onDelete&&<button className="secondary" onClick={()=>onDelete(entry)}><Trash2 size={16}/> حذف</button>}</div>}<div className="entry-whatsapp-actions"><EntryWhatsAppLink entry={entry} data={data}/></div>
 </div></dialog>
}

