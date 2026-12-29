'use client';
import Link from 'next/link';
import Pagination from './Pagination';
import EntrySavedNotice from './EntrySavedNotice';
import LedgerSortSelect from './LedgerSortSelect';
import {ledgerComparator,type LedgerSort} from '../lib/ledger-sort';
import {usePagination} from '../lib/use-pagination';
import {useNotificationNavigation} from '../lib/use-notification-navigation';
import {useSectionState,useAppLayerBack} from '../lib/use-app-navigation';
import CashflowChart from './CashflowChart';
import EntryThumbnail from './EntryThumbnail';
import BrandMark from './BrandMark';
import WorkspaceIntro from './WorkspaceIntro';
import OverviewActions from './OverviewActions';
import NotificationCenter from './NotificationCenter';
import ProfilePanel from './ProfilePanel';
import {normalizeLedgerSearch} from '../lib/ledger-filter';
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
import {Building2,Eye,Wallet,ArrowDownLeft,ArrowUpRight,FileText,RefreshCw,Search,LogOut,ArrowLeft,Printer,Download,House,Layers,ImageIcon,ChevronLeft,X,UserRound,MoreHorizontal,ArrowLeftRight,ChartNoAxesColumn} from 'lucide-react';
import {Entry,entryReference,formatMoney as money,fundingDescription,fundingAllocationDescription,compareStatementOldest} from '../lib/accounts';
import {workItems as defaultItems,workOf,kindOf,categoryFor,kindsFor,uniqueWorkItems,availableWorkItems} from '../lib/categories';
import {ownerReportRows,type OwnerSection} from '../lib/owner-report';
import EntryForm,{newEntry,entryToday} from './EntryForm';
import {useProjectRole,useProjectIdentity} from './ProjectGate';
import BalanceOverview from './BalanceOverview';
import MonthlySummary from './MonthlySummary';
import ReportTools from './ReportTools';
import EntryDetails from './EntryDetails';
import CompactEntries from './CompactEntries';
import FirstPaymentSpendBadge from './FirstPaymentSpendBadge';
import PaymentStatement from './PaymentStatement';
import Credit from './Credit';
import InstallShortcut from './InstallShortcut';
import LowBalanceAlert from './LowBalanceAlert';
import OwnerWorkItems from './OwnerWorkItems';
const labels:Record<string,string>={opening:'رصيد افتتاحي',income:'دفعة واردة',expense:'مصروف',due:'مستحق غير مدفوع',settlement:'تسوية'};
const sections=[{id:'reports',name:'التقارير',title:'التقارير',icon:ChartNoAxesColumn},{id:'home',name:'الرئيسية',title:'متابعة المشروع',icon:House},{id:'payments',name:'الدفعات',title:'الدفعات الواردة',icon:ArrowDownLeft},{id:'expenses',name:'المصروفات',title:'المصروفات',icon:ArrowUpRight},{id:'items',name:'البنود',title:'البنود',icon:Layers},{id:'activity',name:'حركة الخزنة',title:'حركة الخزنة',icon:FileText}] as const;
const total=(rows:Entry[],type:string)=>rows.filter(e=>e.type===type).reduce((n,e)=>n+e.amount,0);
export default function ClientDashboard({onBack}:{onBack?:()=>void}){
 const role=useProjectRole(),identity=useProjectIdentity();
 const [sortOrder,setSortOrder]=useState<LedgerSort>('newest');
 const [profileOpen,setProfileOpen]=useState(false),[ownerMenu,setOwnerMenu]=useState(false),[overviewFilter,setOverviewFilter]=useState(false);
 const [entryForm,setEntryForm]=useState<Entry|null>(null),[savedEntry,setSavedEntry]=useState<Entry|null>(null);
 const [financialReport,setFinancialReport]=useState(false);
 const [itemKinds,setItemKinds]=useState<Record<string,string[]>>({}),[itemRecipientOptional,setItemRecipientOptional]=useState<Record<string,boolean>>({});
 const [data,setData]=useState<Entry[]>([]),[items,setItems]=useState(defaultItems),[loading,setLoading]=useState(true),[ready,setReady]=useState(false),[error,setError]=useState('');
 const [tab,setTab]=useSectionState<OwnerSection>('home','owner'),[search,setSearch]=useState(''),[type,setType]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState('');
 const [category,setCategory]=useState(''),[kind,setKind]=useState(''),[party,setParty]=useState('');
 const [statementId,setStatementId]=useState(''),[detailId,setDetailId]=useState('');
 useAppLayerBack(()=>setOwnerMenu(false),ownerMenu);
 async function load(silent=false){if(!silent)setLoading(true);try{const [a,b]=await Promise.all([loadEntries(),fetch('/api/categories')]);if(!b.ok)throw Error();setData(a);const custom=await b.json() as {name:string,deletedAt?:string|null,kinds?:string[],recipientOptional?:boolean}[];setItems(availableWorkItems(custom));setItemKinds(Object.fromEntries(custom.filter(c=>c.kinds?.length).map(c=>[c.name,c.kinds!])));setItemRecipientOptional(Object.fromEntries(custom.filter(c=>c.recipientOptional===true).map(c=>[c.name,true])));setReady(true);setError('')}catch{setError('تعذر تحديث الحسابات. أعد المحاولة.')}finally{if(!silent)setLoading(false)}}
 useEffect(()=>{let alive=true;const update=()=>{if(alive&&document.visibilityState==='visible')void load(true)};void load();const timer=setInterval(update,30000);window.addEventListener('focus',update);document.addEventListener('visibilitychange',update);return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',update);document.removeEventListener('visibilitychange',update)}},[]);
 const incoming=data.filter(e=>['income','opening'].includes(e.type)),expenses=data.filter(e=>e.type==='expense'),settlements=data.filter(e=>e.type==='settlement');
 const received=incoming.reduce((n,e)=>n+e.amount,0),spent=total(data,'expense'),settlementTotal=total(data,'settlement'),balance=received-spent-settlementTotal+historicalPaidTotal(data);
 const statement=incoming.find(e=>e.id===statementId),detail=data.find(e=>e.id===detailId);
 const filtered=ownerReportRows(data,tab,{search,type,from,to,category,kind,party}).sort(tab==='items'?compareStatementOldest:ledgerComparator(sortOrder)),recent=ownerReportRows(data,'home',{search}).slice(0,5);
 const entryPages=usePagination(filtered,15,JSON.stringify([tab,search,type,from,to,category,kind,party,sortOrder]));
 const reportItems=Array.from(new Set([...items,...filtered.filter(e=>['expense','due'].includes(e.type)).map(e=>workOf(e.category))])).map(name=>{const r=filtered.filter(e=>workOf(e.category)===name&&e.type==='expense');return {name,labor:total(r.filter(e=>kindOf(e.category)==='مصنعيات'),'expense'),materials:total(r.filter(e=>kindOf(e.category)==='مشتريات'),'expense'),total:total(r,'expense')}}).filter(e=>e.total!==0);
 const filteredIncome=total(filtered,'income')+total(filtered,'opening'),filteredSpent=total(filtered,'expense');
 const filteredPaymentSpent=tab==='payments'?combinedPaymentExpenses(data,filtered.map(e=>e.id)).reduce((n,e)=>n+e.amount,0):0;
 const title=tab==='audit'?'سجل النشاط':tab==='home'?'نظرة عامة':sections.find(s=>s.id===tab)?.title||'متابعة المشروع';
 function changeTab(value:OwnerSection){setCategory('');setKind('');setParty('');setOverviewFilter(false);setTab(value);setType('');setSearch('');setFrom('');setTo('');setDetailId('');setStatementId('');window.scrollTo({top:0,behavior:'instant'})}
 async function logout(){try{const r=await fetch('/api/project/access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'lock'})});if(!r.ok)throw Error();window.location.assign('/client')}catch{setError('تعذر تسجيل الخروج. حاول مرة أخرى.')}}
 function exportReport(){const records=tab==='items'?[['البند','مصنعيات','مشتريات','إجمالي المصروف'],...reportItems.map(r=>[r.name,(r.labor/100).toFixed(2),(r.materials/100).toFixed(2),(r.total/100).toFixed(2)])]:[['الرقم المرجعي','التاريخ','الحركة','البيان','الجهة','البند','التصنيف','المبلغ بالجنيه','توزيع الدفعات'],...[...filtered].sort(compareStatementOldest).map(e=>[entryReference(e),e.date,labels[e.type],e.description,e.party,workOf(e.category),kindOf(e.category),(e.amount/100).toFixed(2),e.type==='expense'?fundingAllocationDescription(e,data):''])];const escape=(v:string)=>'"'+(/^[=+@\-\t\r]/.test(v)?"'":'')+v.replaceAll('"','""')+'"';const url=URL.createObjectURL(new Blob(['\uFEFF'+[['أعمال برج العاصمة — صُنع بواسطة معاذ صبري'],...records].map(r=>r.map(escape).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='تقرير-حسابات-البرج.csv';a.click();URL.revokeObjectURL(url)}
 const nav=(mobile=false)=><nav className={mobile?'owner-bottom-nav reference-bottom-nav':'owner-desktop-nav reference-owner-nav'} aria-label={mobile?'التنقل في حساب المالك':'أقسام حساب المالك'}><button className={tab==='home'?'selected':''} onClick={()=>changeTab('home')}><House size={22}/><span>الرئيسية</span></button><button className={['activity','payments','expenses'].includes(tab)?'selected':''} onClick={()=>changeTab('activity')}><ArrowLeftRight size={22}/><span>حركة الخزنة</span></button><button className={tab==='items'?'selected':''} onClick={()=>changeTab('items')}><Layers size={22}/><span>البنود</span></button><button className={tab==='reports'?'selected':''} onClick={()=>changeTab('reports')}><ChartNoAxesColumn size={22}/><span>التقارير</span></button>{!mobile&&<button onClick={()=>setProfileOpen(true)}><UserRound size={22}/><span>الملف الشخصي</span></button>}<button aria-expanded={ownerMenu} onClick={()=>setOwnerMenu(true)}><MoreHorizontal size={22}/><span>المزيد</span></button></nav>;
 function openNotification(id:string){if(id==='cash-low'){changeTab('activity');return}void load(true).then(()=>setDetailId(id))}
 useNotificationNavigation(ready,openNotification);
 const recordList=(rows:Entry[],dense=false)=><><CompactEntries dense={dense} data={data} rows={rows} onOpen={e=>setDetailId(e.id)}/><div className="owner-movement-list owner-expanded-records">{rows.map(e=><article className="owner-movement" key={e.id}><button className="owner-movement-open" onClick={()=>setDetailId(e.id)} aria-label={'تفاصيل '+e.description}><EntryThumbnail entry={e}/><span className="owner-movement-copy"><span className="owner-movement-meta">{labels[e.type]} · <EntryDate entry={e}/></span><small className="operation-reference">{entryReference(e)}</small><b>{entryHeading(e)}</b><FirstPaymentSpendBadge entry={e} data={data}/><MovementBalance entry={e} data={data}/><small>أُضيفت بواسطة: {e.createdBy||'غير مسجّل للعمليات القديمة'}</small><ReviewStatus entry={e}/><small>{e.party}{['expense','due'].includes(e.type)&&' · '+workOf(e.category)}{kindOf(e.category)&&' · '+kindOf(e.category)}</small><strong>{money(e.amount)} <small>ج.م</small></strong><span className="owner-open-hint">عرض التفاصيل <ChevronLeft size={15}/></span></span></button></article>)}</div></>;
 return <div className="client-app simple-client owner-reports owner-app-navigation">
  {role==='admin'&&<div className="client-preview-banner"><span><Eye size={16}/> نسخة المالك</span>{onBack?<button onClick={onBack}>رجوع للإدارة <ArrowLeft size={15}/></button>:<Link href="/">رجوع للإدارة <ArrowLeft size={15}/></Link>}</div>}
  <aside className="reference-owner-sidebar"><BrandMark/>{nav()}<div className="reference-owner-project"><small>المشروع الحالي</small><b>برج العاصمة</b><Building2 size={22}/></div></aside><header className="client-header reference-client-header"><NotificationCenter balance={balance} ready={ready} onOpenEntry={openNotification} onOpenCash={()=>changeTab('activity')} onRefresh={()=>void load()}/><div className="mobile-brand"><BrandMark/><small>أعمال برج العاصمة</small></div><button className="profile-trigger" onClick={()=>setProfileOpen(true)} aria-label="فتح الملف الشخصي"><span>{identity.name.slice(0,1)}</span><b className="desktop-profile-name">{identity.name}</b></button><label className="reference-header-search"><Search size={19}/><input aria-label="بحث في العمليات والتقارير" placeholder="بحث في العمليات والتقارير…" value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')setTab('activity')}}/></label></header>
  <main className={'client-main '+(tab==='home'?'reference-home':'')}>
   {tab==='home'?<WorkspaceIntro name={identity.name}/>:<div className="client-welcome"><div><p className="welcome-greeting">مرحبًا، {identity.name}</p><h1>{title}</h1><p className="owner-section-caption">{tab==='payments'?'الفلوس المحوّلة لأعمال البرج وبيان صرف كل دفعة':tab==='expenses'?'كل مبلغ اتصرف، والبند والجهة الخاصين به':tab==='items'?'إجمالي كل بند، والمصنعيات والمشتريات وتفاصيلها':'راجع جميع الحركات أو ابحث وصدّر تقريرًا'}</p></div><button className="client-refresh" onClick={()=>load()} disabled={loading} aria-label="تحديث الحسابات"><RefreshCw size={17} className={loading?'spin':''}/><span>تحديث</span></button></div>}
   {identity.canAdd&&['home','activity','payments','expenses'].includes(tab)&&<div className="client-entry-shortcuts audit-entry-shortcuts"><button className="primary" onClick={()=>setEntryForm(newEntry('expense',categoryFor(items[0],kindsFor(items[0],itemKinds)[0])))}><ArrowUpRight size={18}/>إضافة مصروف</button></div>}{savedEntry&&<EntrySavedNotice entry={savedEntry} data={error?[]:data} onClose={()=>setSavedEntry(null)}/>}
   {error&&<div className="error" role="alert">{error}<button onClick={()=>load()}>إعادة المحاولة</button></div>}
   {role==='admin'&&<button className="secondary" onClick={()=>changeTab('audit')}>سجل النشاط والدخول · خاص بالإدارة</button>}

   {['activity','payments','expenses','reports'].includes(tab)&&<BalanceOverview income={received} expenses={spent} settlements={settlementTotal} historicalPaid={historicalPaidTotal(data)} ready={ready} incomeCount={incoming.length} expenseCount={expenses.length} onIncome={()=>changeTab('payments')} onExpenses={()=>changeTab('expenses')} onSettlements={()=>changeTab('activity')} onBalance={()=>changeTab('activity')}/>}
   {tab==='audit'&&role==='admin'?<AuditTrail/>:tab==='home'?<>
    <BalanceOverview income={received} expenses={spent} settlements={settlementTotal} historicalPaid={historicalPaidTotal(data)} ready={ready} incomeCount={incoming.length} expenseCount={expenses.length} onIncome={()=>changeTab('payments')} onExpenses={()=>changeTab('expenses')} onSettlements={()=>changeTab('activity')} onBalance={()=>changeTab('activity')}/>
     <OverviewActions canAdd={identity.canAdd} onAdd={()=>setEntryForm(newEntry('expense',items[0]+' — مصنعيات'))} onBrowse={()=>changeTab('activity')} onFilter={()=>{changeTab('activity');setOverviewFilter(true)}} query={search} onQuery={setSearch}/>
     <MonthlySummary data={data}/>
    <section className="owner-quick-section"><h2>متابعة المشروع</h2><div className="owner-quick-grid">{([{id:'payments',name:'الدفعات الواردة',hint:'مبالغ التحويلات وبيانات الصرف',count:incoming.length,icon:ArrowDownLeft},{id:'expenses',name:'المصروفات',hint:'كل عملية صرف وتفاصيلها',count:expenses.length,icon:ArrowUpRight},{id:'items',name:'بنود الأعمال',hint:'مصنعيات ومشتريات لكل بند',count:new Set(expenses.map(e=>workOf(e.category))).size,icon:Layers}] as const).map(tile=>{const {id,name,hint,icon:Icon}=tile;const count='count' in tile?tile.count:undefined;return <button key={id} onClick={()=>changeTab(id)}><span className="owner-quick-icon"><Icon size={24}/></span><span><b>{name}</b><small>{hint}</small></span><span className="owner-quick-count">{count!==undefined&&(ready?count:'—')}<ChevronLeft size={17}/></span></button>})}</div></section>
    <div className="overview-insights"><section className="client-section owner-recent"><div className="owner-recent-heading"><h2>آخر العمليات</h2><button className="reference-show-all" onClick={()=>changeTab('activity')}>عرض الكل <ChevronLeft size={14}/></button></div>{!ready?<div className="client-empty">{loading?'جاري التحميل…':'تعذر تحميل الحسابات.'}</div>:recent.length?recordList(recent,true):<div className="client-empty">لا توجد حركات مسجّلة حتى الآن.</div>}<button className="show-all-operations" onClick={()=>changeTab('activity')}>عرض كل العمليات <ChevronLeft size={15}/></button></section><CashflowChart data={data} ready={ready}/></div>
   </>:<section className="client-section owner-section-content">{['activity','payments','expenses'].includes(tab)&&<div className="cash-section-tabs" role="group" aria-label="نوع حركة الخزنة">{[['activity','الكل'],['expenses','المصروفات'],['payments','الدفعات الواردة']].map(([id,label])=><button key={id} data-cash-kind={id} aria-pressed={tab===id} onClick={()=>changeTab(id as OwnerSection)}>{label}</button>)}</div>}
    <div className="owner-report-toolbar"><label className="client-search"><Search size={16}/><input aria-label="بحث في التقرير" placeholder={tab==='items'?'ابحث في البنود…':'ابحث بالبيان أو الجهة…'} value={search} onChange={e=>setSearch(e.target.value)}/></label>{tab!=='items'&&<LedgerSortSelect value={sortOrder} onChange={setSortOrder}/>}<ReportTools initialOpen={overviewFilter} onPrint={()=>{setFinancialReport(true)}} onExport={exportReport} disabled={!ready} active={[from,to,type,category,kind,party].filter(Boolean).length}><select aria-label="تصفية بند الأعمال" value={category} onChange={e=>setCategory(e.target.value)}><option value="">كل بنود الأعمال</option>{items.map(c=><option key={c}>{c}</option>)}</select><select aria-label="تصفية نوع التكلفة" value={kind} onChange={e=>setKind(e.target.value)}><option value="">كل التقسيمات</option>{Array.from(new Set([...Object.values(itemKinds).flat(),...data.map(e=>kindOf(e.category)).filter(Boolean)])).map(k=><option key={k}>{k}</option>)}</select><select aria-label="الجهة" value={party} onChange={e=>setParty(e.target.value)}><option value="">كل الجهات</option>{Array.from(new Set(data.map(e=>e.party))).sort().map(p=><option key={p}>{p}</option>)}</select><div className="owner-report-dates"><label>من<input type="date" aria-label="من تاريخ" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>إلى<input type="date" aria-label="إلى تاريخ" min={from} value={to} onChange={e=>setTo(e.target.value)}/></label>{(from||to||type||search||category||kind||party)&&<button className="text-button" onClick={()=>{setFrom('');setTo('');setType('');setSearch('');setCategory('');setKind('');setParty('')}}>مسح التصفية</button>}</div>{['activity','reports'].includes(tab)&&<select aria-label="نوع الحركة" value={type} onChange={e=>setType(e.target.value)}><option value="">كل الحركات</option><option value="income">الدفعات</option><option value="expense">المصروفات</option></select>}</ReportTools></div>
    <div className="owner-print-heading"><BrandMark/><b>أعمال برج العاصمة</b><h2>{title}</h2><p>{from||'من بداية المشروع'} {to&&' حتى '+to}{search&&' · بحث: '+search}{type&&' · '+labels[type]}</p></div>
    {tab==='payments'&&<div className="owner-section-summary"><span>{filtered.length} دفعات</span><strong>{money(filteredIncome)} ج.م</strong></div>}{tab==='expenses'&&<div className="owner-section-summary"><span>{filtered.length} عمليات صرف</span><strong>{money(filteredSpent)} ج.م</strong></div>}
    {ready&&tab==='reports'&&<details className="owner-statement-builder"><summary><FileText size={18}/><span>تحديد الدفعات وإعداد بيان صرف</span><ChevronLeft size={17}/></summary><CombinedPaymentStatements data={data} workItems={items} readOnly/></details>}
    {tab==='reports'&&<button className="primary financial-report-button" onClick={()=>setFinancialReport(true)} disabled={!ready}><FileText size={17}/> معاينة / طباعة PDF — حركة الخزنة</button>}{!ready?<div className="client-empty">{loading?'جاري التحميل…':'تعذر تحميل الحسابات.'}</div>:tab==='items'?<OwnerWorkItems rows={filtered} data={data} names={search?items.filter(n=>normalizeLedgerSearch(n).includes(normalizeLedgerSearch(search))):items} itemKinds={itemKinds} itemRecipientOptional={itemRecipientOptional} onChanged={()=>void load(true)}/>:filtered.length?<>{recordList(entryPages.items)}<Pagination state={entryPages}/></>:<div className="client-empty">لا توجد عمليات مطابقة للبحث أو الفترة.</div>}
    <div className="owner-report-footer">{tab==='payments'?<>المستلم: <b>{money(filteredIncome)} ج.م</b><span>·</span>المصروف منها: <b>{money(filteredPaymentSpent)} ج.م</b><span>·</span>الباقي: <b>{money(filteredIncome-filteredPaymentSpent)} ج.م</b></>:tab==='items'?`${reportItems.length} بنود`:<>الدفعات: <b>{money(filteredIncome)} ج.م</b><span>·</span>المصروف: <b>{money(filteredSpent)} ج.م</b></>}<span>جميع المبالغ بالجنيه المصري</span></div>
   </section>}
   <p className="owner-update-note">تتحدث البيانات تلقائيًا أثناء فتح الصفحة. المستحق غير المدفوع لا يخصم من الرصيد.</p>
   {ownerMenu&&<div className="modal-backdrop"><section className="modal mobile-menu" role="dialog" aria-modal="true" aria-labelledby="owner-menu-title"><div className="modal-heading"><h2 id="owner-menu-title">أقسام المشروع</h2><button aria-label="إغلاق قائمة المالك" onClick={()=>setOwnerMenu(false)}><X size={20}/></button></div>{sections.filter(s=>!['home','activity','reports','items','payments','expenses'].includes(s.id)).map(({id,name,icon:Icon})=><button className="secondary" key={id} onClick={()=>{setOwnerMenu(false);changeTab(id)}}><Icon size={19}/>{name}</button>)}<button className="secondary" onClick={()=>{setOwnerMenu(false);setProfileOpen(true)}}><UserRound size={19}/>الملف الشخصي</button><InstallShortcut/>{role!=='admin'&&<button className="secondary" onClick={logout}><LogOut size={19}/> تسجيل الخروج</button>}</section></div>}
   {profileOpen&&<ProfilePanel onClose={()=>setProfileOpen(false)}/>}
   <footer className="client-footer"><span>أعمال برج العاصمة</span><Credit/></footer>
  </main>
  {nav(true)}
  {financialReport&&<FinancialStatement rows={filtered} data={data} from={from} to={to} initialMode={tab==='payments'?'income':tab==='expenses'||tab==='items'?'expense':'all'} titleOverride={tab==='items'?'كشف حساب بنود الأعمال':undefined} onClose={()=>{setFinancialReport(false);}}/>}
  {detail&&<EntryDetails entry={detail} data={data} onClose={()=>setDetailId('')} onEdit={identity.canEdit&&detail.type==='expense'?entry=>{setDetailId('');setEntryForm(entry)}:undefined}/>}
  {statement&&<PaymentStatement payment={statement} data={data} workItems={items} readOnly onClose={()=>setStatementId('')} onExpense={()=>{}}/>}
  {entryForm&&<EntryForm expenseOnly key={entryForm.id||'new'} initial={entryForm} data={data} workItems={items} onClose={()=>setEntryForm(null)} onOpenExisting={entry=>{setEntryForm(null);setDetailId(entry.id)}} onSaved={async saved=>{await load(true);setSavedEntry(saved)}}/>}
  <div className="print-credit"><BrandMark/><Credit/></div>
 </div>
}

