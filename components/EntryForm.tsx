'use client';
import {useAppLayerBack} from '../lib/use-app-navigation';
import {parseMoney} from '../lib/input-validation';
import {useState,useEffect} from 'react';
import {X,Check} from 'lucide-react';
import type {Agreement} from '../lib/project-planning';
import type {CatalogItem} from '../lib/catalog';
import type {Entry} from '../lib/accounts';
import {cairoTime,formatMoney,HISTORICAL_PAID_METHOD,NON_CASH_PAID_METHOD,isNonCashExpense,isSettlement,allocateOldest,entryAllocations,paymentExpenses,paymentSettlements,previouslyReceived} from '../lib/accounts';
import {workOf,kindOf,categoryFor,kindsFor} from '../lib/categories';
import {useProjectIdentity} from './ProjectGate';
import PaymentFunding from './PaymentFunding';
import Credit from './Credit';
import DirectoryNameEditor from './DirectoryNameEditor';
import PartyPicker from './PartyPicker';
const methods=['نقدي','تحويل بنكي','إنستاباي','محفظة إلكترونية','شيك'];
export const entryToday=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'});
export const newEntry=(type:string,category:string):Entry=>({id:'',type,date:entryToday(),time:null,amount:0,category:['income','opening'].includes(type)?'تمويل المشروع':type==='settlement'?'تسويات':category,party:'',description:'',method:type==='settlement'?'تسوية':'نقدي',ref:'',paymentId:null,paymentAllocations:[]});
export default function EntryForm({initial,data,workItems,onClose,onSaved,onOpenExisting,expenseOnly=false}:{initial:Entry,expenseOnly?:boolean,data:Entry[],workItems:string[],onClose:()=>void,onSaved:(entry:Entry)=>Promise<void>|void,onOpenExisting?:(entry:Entry)=>void}){
 useAppLayerBack(onClose);
 const identity=useProjectIdentity();const admin=identity.role==='admin';
 const [form,setForm]=useState(initial),[amount,setAmount]=useState(initial.amount?String(initial.amount/100):''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[duplicates,setDuplicates]=useState<Entry[]>([]);
 const [manualFunding,setManualFunding]=useState(!!initial.id||!!initial.paymentId),[customDescription,setCustomDescription]=useState(!!initial.description);
 let totalAmount=0;try{totalAmount=parseMoney(amount,{allowZero:true})}catch{}
 const automatic=allocateOldest(data,totalAmount,form.id);
 const effectiveForm={...form,paymentId:form.type==='settlement'?form.paymentId:(manualFunding?form.paymentId:null),paymentAllocations:form.type==='expense'?(manualFunding?form.paymentAllocations:automatic):[]};
 const [selectedMaterial,setSelectedMaterial]=useState('');
 const [itemKinds,setItemKinds]=useState<Record<string,string[]>>({});
 const [catalog,setCatalog]=useState<CatalogItem[]>([]),[agreements,setAgreements]=useState<Agreement[]>([]);
 useEffect(()=>{let active=true;fetch('/api/categories').then(r=>r.ok?r.json():Promise.reject()).then(rows=>{if(active){const settings:Record<string,string[]>=Object.fromEntries(rows.filter((r:{kinds?:string[]})=>r.kinds?.length).map((r:{name:string,kinds:string[]})=>[r.name,r.kinds]));setItemKinds(settings);if(!initial.id)setForm(f=>{if(!['expense','due'].includes(f.type))return f;const choices=kindsFor(workOf(f.category),settings);return choices.some(k=>categoryFor(workOf(f.category),k)===f.category)?f:{...f,category:categoryFor(workOf(f.category),choices[0])}})}}).catch(()=>{});fetch('/api/catalog').then(r=>r.ok?r.json():Promise.reject()).then(v=>{if(active)setCatalog((v as {items:CatalogItem[]}).items)}).catch(()=>{});fetch('/api/planning').then(r=>r.ok?r.json():Promise.reject()).then(v=>{if(active)setAgreements((v as {agreements:Agreement[]}).agreements)}).catch(()=>{});return()=>{active=false}},[]);
 const parties=Array.from(new Set([...data.map(e=>e.party),...catalog.filter(e=>e.kind==='party'&&!e.deletedAt).map(e=>e.name)])).filter(name=>!catalog.some(e=>e.kind==='party'&&e.name===name&&e.deletedAt)).sort();
 const matchingAgreements=agreements.filter(a=>(a.party===form.party&&workOf(a.workItem)===workOf(form.category)&&a.kind===kindOf(form.category))||a.id===form.agreementId);
 const materials=catalog.filter(e=>e.kind==='material'&&!e.deletedAt);
 const update=(fields:Partial<Entry>)=>{setForm(f=>{const next={...f,...fields};if((fields.party!==undefined||fields.category!==undefined)&&fields.agreementId===undefined)next.agreementId=null;if(!customDescription&&fields.description===undefined&&next.type==='expense')next.description=kindOf(next.category)==='مصنعيات'&&next.party.trim()?'دفعة لـ'+next.party.trim()+' عن '+workOf(next.category):'';return next});setDuplicates([]);setError('')};
 async function save(override=false){
  if(busy)return;setBusy(true);setError('');
  try{
   const total=parseMoney(amount);
   if(['expense','due'].includes(form.type)&&!form.description.trim())throw Error('اكتب بيان المصروف قبل الحفظ.');
   if(isSettlement(form)){
    if(!form.paymentId)throw Error('اختار الدفعة التي سيُعاد منها المبلغ.');
    const payment=data.find(e=>e.id===form.paymentId);const used=payment?paymentExpenses(data.filter(e=>e.id!==form.id),payment.id).reduce((n,e)=>n+e.amount,0):0;const returned=payment?paymentSettlements(data.filter(e=>e.id!==form.id),payment.id).reduce((n,e)=>n+e.amount,0):0;
    if(!payment||total>Math.max(0,payment.amount-used-returned))throw Error('مبلغ التسوية أكبر من الرصيد المتبقي في الدفعة.');
   }
   if(form.type==='expense'&&!isNonCashExpense(form)&&entryAllocations(effectiveForm).reduce((n,a)=>n+a.amount,0)!==total)throw Error('رصيد الدفعات غير كافٍ أو توزيع المصروف غير مكتمل. راجع الدفعات قبل الحفظ.');
   if(form.type==='expense'&&!isNonCashExpense(form)&&entryAllocations(effectiveForm).some(a=>a.amount>(data.find(p=>p.id===a.paymentId)?.amount||0)-paymentExpenses(data.filter(e=>e.id!==form.id),a.paymentId).reduce((n,e)=>n+e.amount,0)))throw Error('المبلغ يتجاوز الرصيد المتاح في إحدى الدفعات.');
   const body={...effectiveForm,...(isNonCashExpense(form)?{paymentId:null,paymentAllocations:[]}:{}),amount:total,time:form.id?form.time||null:null,description:form.description.trim()||'دفعة من '+form.party,allowDuplicate:override,duplicateIds:override?duplicates.map(e=>e.id):[]};
   const r=await fetch('/api/entries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   const v=await r.json() as Entry & {code?:string,duplicates?:Entry[],error?:string};if(v.code==='SIMILAR_EXPENSE'){setDuplicates(v.duplicates||[]);return}if(!r.ok)throw Error(v.error||'تعذر الحفظ');
   window.dispatchEvent(new Event('bunyan-ledger-saved'));await onSaved(v);onClose();
  }catch(e){setError(e instanceof Error?e.message:'تعذر حفظ العملية.')}finally{setBusy(false)}
 }
 const settlement=isSettlement(form),expense=['expense','due'].includes(form.type);
 const paymentMethods=form.type==='expense'?[...methods,HISTORICAL_PAID_METHOD]:methods;
 return <div className="modal-backdrop"><section className="modal simple-entry-modal" role="dialog" aria-modal="true" aria-labelledby="simple-entry-title"><div className="modal-heading"><div><p className="eyebrow">بُنيان</p><h2 id="simple-entry-title">{form.id?'تعديل ': 'إضافة '}{expense?'مصروف':settlement?'تسوية':form.type==='opening'?'رصيد افتتاحي':'دفعة'}</h2></div><button type="button" aria-label="إغلاق الإضافة" disabled={busy} onClick={onClose}><X/></button></div>
 <form onSubmit={e=>{e.preventDefault();void save()}}>
 {admin&&!expenseOnly&&!form.id&&<div className="entry-type-picker">{[['expense','مصروف'],['income','دفعة واردة'],['settlement','تسويات']].map(([v,label])=><button type="button" key={v} aria-pressed={form.type===v} className={form.type===v?'chosen':''} onClick={()=>update({type:v,method:v==='settlement'?'تسوية':'نقدي',category:v==='income'?'تمويل المشروع':v==='settlement'?'تسويات':categoryFor(workItems[0],'مصنعيات'),party:v==='settlement'?'':form.party,paymentId:null,paymentAllocations:[]})}>{label}</button>)}</div>}
 <label className="entry-amount-label">المبلغ · ج.م<input autoFocus required inputMode="decimal" type="text" value={amount} placeholder="0.00" onChange={e=>{setAmount(e.target.value);setDuplicates([])}}/></label>
 {expense&&<label>بيان المصروف<input required aria-label="بيان المصروف" maxLength={500} value={form.description} onChange={e=>{setCustomDescription(true);update({description:e.target.value})}} placeholder="مثال: شراء أسمنت للدور الثاني"/></label>}
 {settlement&&<label>الدفعة المراد تسويتها<select required aria-label="الدفعة المراد تسويتها" value={form.paymentId||''} onChange={e=>{const payment=data.find(p=>p.id===e.target.value);update({paymentId:e.target.value||null,party:payment?.party||'',description:payment?`تسوية من دفعة ${payment.description}`:''})}}><option value="">اختار الدفعة</option>{data.filter(p=>['income','opening'].includes(p.type)&&!p.deletedAt).sort((a,b)=>b.date.localeCompare(a.date)).map(p=>{const used=paymentExpenses(data,p.id).reduce((n,e)=>n+e.amount,0),returned=paymentSettlements(data,p.id).reduce((n,e)=>n+e.amount,0),available=Math.max(0,p.amount-used-returned);return <option key={p.id} value={p.id} disabled={!available}>{p.date} · {p.party} · متاح {formatMoney(available)} ج.م</option>})}</select><small>التسوية ترجع جزءًا من الدفعة ولا تُحسب مصروفًا.</small></label>}
 {expense&&<><label>البند<select aria-label="بند الأعمال" value={workOf(form.category)} onChange={e=>update({category:categoryFor(e.target.value,kindsFor(e.target.value,itemKinds).includes(kindOf(form.category))?kindOf(form.category):kindsFor(e.target.value,itemKinds)[0])})}>{!workItems.includes(workOf(form.category))&&<option>{workOf(form.category)}</option>}{workItems.map(w=><option key={w}>{w}</option>)}</select></label>{kindsFor(workOf(form.category),itemKinds).length>1||kindsFor(workOf(form.category),itemKinds)[0]!=='مصروف'?<fieldset className="kind-field"><legend>نوع المصروف</legend><div className="kind-picker">{kindsFor(workOf(form.category),itemKinds).map(k=><button type="button" key={k} aria-pressed={kindOf(form.category)===k} className={kindOf(form.category)===k?'chosen':''} onClick={()=>update({category:categoryFor(workOf(form.category),k)})}>{k==='مشتريات'?'خامات / مشتريات':k}</button>)}</div></fieldset>:null}</>}
 {expense&&form.id&&!kindsFor(workOf(form.category),itemKinds).some(k=>categoryFor(workOf(form.category),k)===form.category)&&<p className="form-hint">التقسيم المحفوظ للعملية: {kindOf(form.category)||'مصروف'}</p>}
 {expense&&kindOf(form.category)==='مشتريات'&&materials.length>0&&<label>المادة<select aria-label="اختيار مادة" defaultValue="" onChange={e=>{if(e.target.value){setCustomDescription(true);setSelectedMaterial(e.target.value);update({description:e.target.value})}}}><option value="">اختياري — اختر مادة</option>{materials.map(m=><option key={m.id}>{m.name}</option>)}</select></label>}
 {selectedMaterial&&<DirectoryNameEditor kind="material" name={selectedMaterial} onSaved={name=>{setSelectedMaterial(name);update({description:name});window.dispatchEvent(new Event('focus'))}}/>}
 {!settlement&&<><PartyPicker value={form.party} names={parties} onChange={party=>update({party})} label={expense?'لمين؟ اسم العامل أو المورد':'الدفعة من مين؟'}/>{!form.id&&parties.includes(form.party)&&<DirectoryNameEditor kind="party" name={form.party} onSaved={party=>{update({party});window.dispatchEvent(new Event('focus'))}}/>}{form.type==='expense'&&form.party.trim()&&<small className="previously-received" role="status">سبق استلام {form.party}: {formatMoney(previouslyReceived(data,form.party,form.id))} ج.م — بدون المصروف الحالي</small>}</>}
 {expense&&(matchingAgreements.length>0||form.agreementId)&&<label>الاتفاق المرتبط<select aria-label="الاتفاق المرتبط" value={form.agreementId||''} onChange={e=>update({agreementId:e.target.value||null})}><option value="">بدون اتفاق</option>{matchingAgreements.map(a=><option key={a.id} value={a.id}>{a.party} · {a.workItem} · {formatMoney(a.agreed)} ج.م</option>)}</select><small>اختيار «بدون اتفاق» يفصل الربط فقط ويحفظ المصروف.</small></label>}
 <div className="form-grid"><label>طريقة الدفع<select value={form.method} onChange={e=>update({method:e.target.value,...(e.target.value===HISTORICAL_PAID_METHOD?{paymentId:null,paymentAllocations:[]}: {})})}>{!paymentMethods.includes(form.method)&&<option>{form.method}</option>}{paymentMethods.map(m=><option key={m} value={m}>{m===HISTORICAL_PAID_METHOD?'مدفوع قبل الرصيد الافتتاحي — بدون خصم من الرصيد الحالي':m}</option>)}</select></label><label>التاريخ<input required type="date" value={form.date} onChange={e=>update({date:e.target.value,time:!form.id&&e.target.value!==entryToday()?null:form.time})}/></label></div>
 {form.type==='expense'&&form.method===HISTORICAL_PAID_METHOD&&<p className="form-hint" role="note">مصروف مدفوع سابقًا: يدخل في إجمالي المصروفات والبند، ولا يخصم من الرصيد الحالي أو الدفعات. اختار تاريخ الصرف قبل تاريخ الرصيد الافتتاحي.</p>}
 {form.type==='expense'&&!isNonCashExpense(form)&&<><div className="funding-mode"><button type="button" className="secondary" aria-pressed={!manualFunding} onClick={()=>setManualFunding(false)}>تلقائي · الأقدم أولًا</button><button type="button" className="secondary" aria-pressed={manualFunding} onClick={()=>{update({paymentId:null,paymentAllocations:entryAllocations(effectiveForm)});setManualFunding(true)}}>تغيير الدفعات يدويًا</button></div>{manualFunding&&<PaymentFunding entry={effectiveForm} total={totalAmount} data={data} automatic={!manualFunding} onChange={paymentAllocations=>{setManualFunding(true);update({paymentId:null,paymentAllocations})}}/>}</>}
 <div className="entry-more">{!expense&&<label>البيان / ملاحظة<input maxLength={500} value={form.description} onChange={e=>{setCustomDescription(true);update({description:e.target.value})}} placeholder="مثال: مصنعية كهرباء الدور الأول"/></label>}{form.type==='expense'&&<label>مصدر المبلغ<select value={form.method===HISTORICAL_PAID_METHOD?'historical':form.method===NON_CASH_PAID_METHOD?'outside':'current'} onChange={e=>update({method:e.target.value==='historical'?HISTORICAL_PAID_METHOD:e.target.value==='outside'?NON_CASH_PAID_METHOD:'نقدي',paymentId:null,paymentAllocations:[]})}><option value="current">من رصيد المشروع</option><option value="outside">من خارج رصيد المشروع</option><option value="historical">مصروف قديم قبل الرصيد الافتتاحي</option></select></label>}</div>
 <p className="entry-save-note">الحساب: {identity.name} · {admin?'مراجَع':'تحت المراجعة'}</p>
 {duplicates.length>0&&<section className="duplicate-warning" role="alert"><h3>في مصروف مشابه مسجّل قبل كده</h3><p>راجع العملية عشان ما تتحسبش مرتين.</p>{duplicates.map(e=><article key={e.id}><b>{formatMoney(e.amount)} ج.م · {e.party}</b><span>{e.date} · {e.category}</span><small>أُضيفت بواسطة: {e.createdBy||'غير مسجّل للعمليات القديمة'}</small><button type="button" className="text-button" disabled={busy} onClick={()=>onOpenExisting?.(e)}>عرض العملية المسجّلة</button></article>)}<button type="button" className="secondary" disabled={busy} onClick={()=>void save(true)}>ده مصروف مختلف — إضافة رغم التشابه</button></section>}
 {error&&<p className="gate-error" role="alert">{error}</p>}
 <div className="modal-footer"><button type="submit" className="primary" disabled={busy}><Check size={18}/>{busy?'جاري الحفظ…':form.id?'حفظ التعديل':'حفظ'}</button><button type="button" className="secondary" disabled={busy} onClick={onClose}>إلغاء</button></div>
 </form><div className="modal-credit"><Credit/></div></section></div>
}

