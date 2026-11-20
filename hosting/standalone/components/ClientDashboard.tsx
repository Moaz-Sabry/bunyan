'use client';
import CashflowChart from './CashflowChart';
import ProfilePanel from './ProfilePanel';
import {loadEntries} from '../lib/load-entries';
import MovementBalance from './MovementBalance';
import AuditTrail from './AuditTrail';
import CombinedPaymentStatements from './CombinedPaymentStatements';
import {historicalPaidTotal} from '../lib/accounts';
import {entryHeading} from '../lib/entry-label';
import {combinedPaymentExpenses} from '../lib/payment-statement';
import ReviewStatus from './ReviewStatus';
import EntryDate from './EntryDate';
import FinancialStatement from './FinancialStatement';
import {useEffect,useState} from 'react';
import {Building2,Eye,Wallet,ArrowDownLeft,ArrowUpRight,FileText,RefreshCw,Search,LogOut,ArrowLeft,Printer,Download,House,Layers,ImageIcon,ChevronLeft,X} from 'lucide-react';
import {Entry,entryReference,formatMoney as money,fundingDescription} from '../lib/accounts';
import {workItems as defaultItems,workOf,kindOf,uniqueWorkItems,availableWorkItems} from '../lib/categories';
import {ownerReportRows,type OwnerSection} from '../lib/owner-report';
import EntryForm,{newEntry,entryToday} from './EntryForm';
import {useProjectRole,useProjectIdentity} from './ProjectGate';
import BalanceOverview from './BalanceOverview';
import ReportTools from './ReportTools';
import EntryDetails from './EntryDetails';
import CompactEntries from './CompactEntries';
import PaymentStatement from './PaymentStatement';
import Credit from './Credit';
import InstallShortcut from './InstallShortcut';
import LowBalanceAlert from './LowBalanceAlert';
import OwnerWorkItems from './OwnerWorkItems';
const labels:Record<string,string>={opening:'رصيد افتتاحي',income:'دفعة واردة',expense:'مصروف',due:'مستحق غير مدفوع'};
const sections=[{id:'home',name:'الرئيسية',title:'متابعة المشروع',icon:House},{id:'payments',name:'الدفعات',title:'الدفعات الواردة',icon:ArrowDownLeft},{id:'expenses',name:'المصروفات',title:'تفاصيل المصروفات',icon:ArrowUpRight},{id:'items',name:'البنود',title:'البنود وإجمالياتها',icon:Layers},{id:'activity',name:'كل الحركة',title:'حركة الحسابات والتقارير',icon:FileText}] as const;
const total=(rows:Entry[],type:string)=>rows.filter(e=>e.type===type).reduce((n,e)=>n+e.amount,0);
export default function ClientDashboard({onBack}:{onBack?:()=>void}){
 const role=useProjectRole(),identity=useProjectIdentity();
 const [profileOpen,setProfileOpen]=useState(false);
 const [entryForm,setEntryForm]=useState<Entry|null>(null),[savedNotice,setSavedNotice]=useState('');
 const [financialReport,setFinancialReport]=useState(false);
 const [data,setData]=useState<Entry[]>([]),[items,setItems]=useState(defaultItems),[loading,setLoading]=useState(true),[ready,setReady]=useState(false),[error,setError]=useState('');
 const [tab,setTab]=useState<OwnerSection>('home'),[search,setSearch]=useState(''),[type,setType]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState('');
 const [statementId,setStatementId]=useState(''),[detailId,setDetailId]=useState(''),[updated,setUpdated]=useState('');
 async function load(silent=false){if(!silent)setLoading(true);try{const [a,b]=await Promise.all([loadEntries(),fetch('/api/categories')]);if(!b.ok)throw Error();setData(a);const custom=await b.json() as {name:string,deletedAt?:string|null}[];setItems(availableWorkItems(custom));setReady(true);setError('');setUpdated(new Date().toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit',timeZone:'Africa/Cairo'}))}catch{setError('تعذر تحديث الحسابات. أعد المحاولة.')}finally{if(!silent)setLoading(false)}}
 useEffect(()=>{let alive=true;const update=()=>{if(alive&&document.visibilityState==='visible')void load(true)};void load();const timer=setInterval(update,30000);window.addEventListener('focus',update);document.addEventListener('visibilitychange',update);return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',update);document.removeEventListener('visibilitychange',update)}},[]);
 const incoming=data.filter(e=>['income','opening'].includes(e.type)),expenses=data.filter(e=>e.type==='expense');
 const received=incoming.reduce((n,e)=>n+e.amount,0),spent=total(data,'expense'),balance=received-spent+historicalPaidTotal(data);
 const statement=incoming.find(e=>e.id===statementId),detail=data.find(e=>e.id===detailId);
 const filtered=ownerReportRows(data,tab,{search,type,from,to}),recent=ownerReportRows(data,'activity').slice(0,5);
 const reportItems=Array.from(new Set([...items,...filtered.filter(e=>['expense','due'].includes(e.type)).map(e=>workOf(e.category))])).map(name=>{const r=filtered.filter(e=>workOf(e.category)===name&&e.type==='expense');return {name,labor:total(r.filter(e=>kindOf(e.category)==='مصنعيات'),'expense'),materials:total(r.filter(e=>kindOf(e.category)==='مشتريات'),'expense'),total:total(r,'expense')}}).filter(e=>e.total!==0);
 const filteredIncome=total(filtered,'income')+total(filtered,'opening'),filteredSpent=total(filtered,'expense');
 const filteredPaymentSpent=tab==='payments'?combinedPaymentExpenses(data,filtered.map(e=>e.id)).reduce((n,e)=>n+e.amount,0):0;
 const title=tab==='audit'?'سجل النشاط':tab==='home'?'نظرة عامة':sections.find(s=>s.id===tab)?.title||'متابعة المشروع';
 function changeTab(value:OwnerSection){setTab(value);setType('');setSearch('');setFrom('');setTo('');setDetailId('');setStatementId('');window.scrollTo({top:0,behavior:'instant'})}
 async function logout(){try{const r=await fetch('/api/project/access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'lock'})});if(!r.ok)throw Error();window.location.assign('/client')}catch{setError('تعذر تسجيل الخروج. حاول مرة أخرى.')}}
 function exportReport(){const records=tab==='items'?[['البند','مصنعيات','مشتريات','إجمالي المصروف'],...reportItems.map(r=>[r.name,(r.labor/100).toFixed(2),(r.materials/100).toFixed(2),(r.total/100).toFixed(2)])]:[['الرقم المرجعي','التاريخ','الوقت (القاهرة)','الحركة','البيان','الجهة','البند','التصنيف','المبلغ بالجنيه','توزيع الدفعات'],...filtered.map(e=>[entryReference(e),e.date,e.time||'',labels[e.type],e.description,e.party,workOf(e.category),kindOf(e.category),(e.amount/100).toFixed(2),e.type==='expense'?fundingDescription(e,data):''])];const escape=(v:string)=>'"'+(/^[=+@\-\t\r]/.test(v)?"'":'')+v.replaceAll('"','""')+'"';const url=URL.createObjectURL(new Blob(['\uFEFF'+[['أعمال برج العاصمة — صُنع بواسطة معاذ صبري'],...records].map(r=>r.map(escape).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='تقرير-حسابات-البرج.csv';a.click();URL.revokeObjectURL(url)}
 const nav=(mobile=false)=><nav className={mobile?'owner-bottom-nav':'owner-desktop-nav'} aria-label={mobile?'التنقل في حساب المالك':'أقسام حساب المالك'}>{sections.map(({id,name,icon:Icon})=><button key={id} aria-current={tab===id?'page':undefined} className={tab===id?'selected':''} onClick={()=>changeTab(id)}><Icon size={21}/><span>{name}</span></button>)}</nav>;
 const recordList=(rows:Entry[],dense=false)=><><CompactEntries dense={dense} data={data} rows={rows} onOpen={e=>setDetailId(e.id)}/><div className="owner-movement-list owner-expanded-records">{rows.map(e=><article className="owner-movement" key={e.id}><button className="owner-movement-open" onClick={()=>setDetailId(e.id)} aria-label={'تفاصيل '+e.description}><span className={'owner-movement-icon '+e.type}>{['income','opening'].includes(e.type)?<ArrowDownLeft size={22}/>:e.type==='expense'?<ArrowUpRight size={22}/>:<FileText size={22}/>}</span><span className="owner-movement-copy"><span className="owner-movement-meta">{labels[e.type]} · <EntryDate entry={e}/></span><small className="operation-reference">{entryReference(e)}</small><b>{entryHeading(e)}</b><MovementBalance entry={e} data={data}/><small>أُضيفت بواسطة: {e.createdBy||'غير مسجّل للعمليات القديمة'}</small><ReviewStatus entry={e}/><small>{e.party}{['expense','due'].includes(e.type)&&' · '+workOf(e.category)}{kindOf(e.category)&&' · '+kindOf(e.category)}</small><strong>{money(e.amount)} <small>ج.م</small></strong><span className="owner-open-hint">عرض التفاصيل <ChevronLeft size={15}/></span></span></button>{['income','opening'].includes(e.type)&&<button className="owner-payment-button" onClick={()=>setStatementId(e.id)}><FileText size={16}/> بيان صرف الدفعة</button>}</article>)}</div></>;
 return <div className="client-app simple-client owner-reports owner-app-navigation">
  {role==='admin'&&<div className="client-preview-banner"><span><Eye size={16}/> نسخة المالك</span>{onBack?<button onClick={onBack}>رجوع للإدارة <ArrowLeft size={15}/></button>:<a href="/">رجوع للإدارة <ArrowLeft size={15}/></a>}</div>}
  <header className="client-header"><div className="client-logo"><span><Building2 size={25}/></span><div><b>بُنيان</b><small>أعمال برج العاصمة</small></div></div><div className="client-header-actions"><button className="profile-trigger" onClick={()=>setProfileOpen(true)} aria-label="فتح الملف الشخصي"><span>{identity.name.slice(0,1)}</span></button><InstallShortcut/>{role!=='admin'&&<button className="client-signout" aria-label="تسجيل الخروج" onClick={logout}><LogOut size={17}/><span>خروج</span></button>}</div></header>
  {nav()}
  <main className="client-main">
   <div className="client-welcome"><div>{tab!=='home'&&<button className="owner-back-home" onClick={()=>changeTab('home')}><ArrowLeft size={16}/> الرئيسية</button>}<p className="welcome-greeting">مرحبًا، {identity.name}</p><h1>{tab==='home'?'ملخص المشروع':title}</h1><p className="owner-section-caption">{tab==='home'?'ملخص الحسابات وآخر تحديثات المشروع':tab==='payments'?'الفلوس المحوّلة لأعمال البرج وبيان صرف كل دفعة':tab==='expenses'?'كل مبلغ اتصرف، والبند والجهة الخاصين به':tab==='items'?'إجمالي كل بند، والمصنعيات والمشتريات وتفاصيلها':'راجع جميع الحركات أو ابحث وصدّر تقريرًا'}</p></div><button className="client-refresh" onClick={()=>load()} disabled={loading} aria-label="تحديث الحسابات"><RefreshCw size={17} className={loading?'spin':''}/><span>تحديث</span></button></div>
   {identity.canAdd&&<div className="client-entry-shortcuts"><button className="primary" onClick={()=>setEntryForm(newEntry('expense',items[0]+' — مصنعيات'))}><ArrowUpRight size={18}/>إضافة مصروف</button></div>}{savedNotice&&<p role="status" className="success-note">{savedNotice}</p>}
   {error&&<div className="error" role="alert">{error}<button onClick={()=>load()}>إعادة المحاولة</button></div>}
   {role==='admin'&&<button className="secondary" onClick={()=>changeTab('audit')}>سجل النشاط والدخول · خاص بالإدارة</button>}

   {tab==='audit'&&role==='admin'?<AuditTrail/>:tab==='home'?<>
    <BalanceOverview income={received} expenses={spent} historicalPaid={historicalPaidTotal(data)} ready={ready} incomeCount={incoming.length} expenseCount={expenses.length} onIncome={()=>changeTab('payments')} onExpenses={()=>changeTab('expenses')} onBalance={()=>changeTab('activity')}/>
    <LowBalanceAlert balance={balance} ready={ready&&!error}/>
    <section className="owner-quick-section"><h2>متابعة المشروع</h2><div className="owner-quick-grid">{([{id:'payments',name:'الدفعات الواردة',hint:'مبالغ التحويلات وبيانات الصرف',count:incoming.length,icon:ArrowDownLeft},{id:'expenses',name:'المصروفات',hint:'كل عملية صرف وتفاصيلها',count:expenses.length,icon:ArrowUpRight},{id:'items',name:'بنود الأعمال',hint:'مصنعيات ومشتريات لكل بند',count:new Set(expenses.map(e=>workOf(e.category))).size,icon:Layers}] as const).map(tile=>{const {id,name,hint,icon:Icon}=tile;const count='count' in tile?tile.count:undefined;return <button key={id} onClick={()=>changeTab(id)}><span className="owner-quick-icon"><Icon size={24}/></span><span><b>{name}</b><small>{hint}</small></span><span className="owner-quick-count">{count!==undefined&&(ready?count:'—')}<ChevronLeft size={17}/></span></button>})}</div></section>
    <div className="overview-insights"><section className="client-section owner-recent"><div className="owner-recent-heading"><h2>آخر الحركات</h2></div>{!ready?<div className="client-empty">{loading?'جاري التحميل…':'تعذر تحميل الحسابات.'}</div>:recent.length?recordList(recent,true):<div className="client-empty">لا توجد حركات مسجّلة حتى الآن.</div>}</section><CashflowChart data={data} ready={ready}/></div>
   </>:<section className="client-section owner-section-content">
    <div className="owner-report-toolbar"><label className="client-search"><Search size={16}/><input aria-label="بحث في التقرير" placeholder={tab==='items'?'ابحث في البنود…':'ابحث بالبيان أو الجهة…'} value={search} onChange={e=>setSearch(e.target.value)}/></label><ReportTools onPrint={['payments','expenses','activity'].includes(tab)?()=>setFinancialReport(true):undefined} onExport={exportReport} disabled={!ready} active={[from,to,type].filter(Boolean).length}><div className="owner-report-dates"><label>من<input type="date" aria-label="من تاريخ" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>إلى<input type="date" aria-label="إلى تاريخ" min={from} value={to} onChange={e=>setTo(e.target.value)}/></label>{(from||to||type||search)&&<button className="text-button" onClick={()=>{setFrom('');setTo('');setType('');setSearch('')}}>مسح التصفية</button>}</div>{tab==='activity'&&<select aria-label="نوع الحركة" value={type} onChange={e=>setType(e.target.value)}><option value="">كل الحركات</option><option value="income">الدفعات</option><option value="expense">المصروفات</option><option value="due">المستحقات غير المدفوعة</option></select>}</ReportTools></div>
    <div className="owner-print-heading"><b>بُنيان · أعمال برج العاصمة</b><h2>{title}</h2><p>{from||'من بداية المشروع'} {to&&' حتى '+to}{search&&' · بحث: '+search}{type&&' · '+labels[type]}</p></div>
    {tab==='payments'&&<div className="owner-section-summary"><span>{filtered.length} دفعات</span><strong>{money(filteredIncome)} ج.م</strong></div>}{tab==='expenses'&&<div className="owner-section-summary"><span>{filtered.length} عمليات صرف</span><strong>{money(filteredSpent)} ج.م</strong></div>}
    {ready&&tab==='payments'&&<details className="owner-statement-builder"><summary><FileText size={18}/><span>تحديد الدفعات وإعداد بيان صرف</span><ChevronLeft size={17}/></summary><CombinedPaymentStatements data={data} workItems={items} readOnly/></details>}
    {!ready?<div className="client-empty">{loading?'جاري التحميل…':'تعذر تحميل الحسابات.'}</div>:tab==='items'?reportItems.length?<OwnerWorkItems rows={filtered} names={items}/>:<div className="client-empty">لا توجد مصروفات على البنود في هذه الفترة.</div>:filtered.length?recordList(filtered):<div className="client-empty">لا توجد عمليات مطابقة للبحث أو الفترة.</div>}
    <div className="owner-report-footer">{tab==='payments'?<>المستلم: <b>{money(filteredIncome)} ج.م</b><span>·</span>المصروف منها: <b>{money(filteredPaymentSpent)} ج.م</b><span>·</span>الباقي: <b>{money(filteredIncome-filteredPaymentSpent)} ج.م</b></>:tab==='items'?`${reportItems.length} بنود`:<>الدفعات: <b>{money(filteredIncome)} ج.م</b><span>·</span>المصروف: <b>{money(filteredSpent)} ج.م</b></>}<span>جميع المبالغ بالجنيه المصري</span></div>
   </section>}
   <p className="owner-update-note">آخر تحديث: {updated||'—'} · مرحبًا {identity.name} · تتحدث البيانات تلقائيًا أثناء فتح الصفحة. المستحق غير المدفوع لا يخصم من الرصيد.</p>
   {profileOpen&&<ProfilePanel onClose={()=>setProfileOpen(false)}/>}
   <footer className="client-footer"><span>أعمال برج العاصمة</span><Credit/></footer>
  </main>
  {nav(true)}
  {financialReport&&<FinancialStatement rows={filtered} data={data} from={from} to={to} onClose={()=>setFinancialReport(false)}/>}
  {detail&&<EntryDetails entry={detail} data={data} onClose={()=>setDetailId('')} onStatement={(id)=>{setDetailId('');setStatementId(id)}} onEdit={identity.canEdit&&detail.type==='expense'?entry=>{setDetailId('');setEntryForm(entry)}:undefined} onRepeat={identity.canAdd&&detail.type==='expense'?entry=>{setDetailId('');setEntryForm({...entry,id:'',reference:null,version:undefined,date:entryToday(),amount:entry.amount,createdBy:null,createdById:null,paymentId:null,paymentAllocations:[]})}:undefined}/>}
  {statement&&<PaymentStatement payment={statement} data={data} workItems={items} readOnly onClose={()=>setStatementId('')} onExpense={()=>{}}/>}
  {entryForm&&<EntryForm expenseOnly key={entryForm.id||'new'} initial={entryForm} data={data} workItems={items} onClose={()=>setEntryForm(null)} onOpenExisting={entry=>{setEntryForm(null);setDetailId(entry.id)}} onSaved={async()=>{setSavedNotice(identity.role==='admin'?'تم حفظ العملية ومراجعتها':'تم حفظ العملية — تحت المراجعة');await load(true)}}/>}
  <div className="print-credit"><Credit/></div>
 </div>
}
