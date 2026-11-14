import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,dirname} from 'node:path';
import vm from 'node:vm';
const require=createRequire(import.meta.url),ts=require('typescript'),React=require('react');
const realPortal=require('react-dom').createPortal;
const body={nodeType:1},document={body};
function compile(file,overrides={},cache=new Map()){
 file=resolve(file);if(cache.has(file))return cache.get(file).exports;
 const module={exports:{}};cache.set(file,module);
 const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const localRequire=name=>{
  if(name in overrides)return overrides[name];
  if(name.startsWith('.')){const base=resolve(dirname(file),name),path=[base,base+'.tsx',base+'.ts'].find(existsSync);if(path)return compile(path,overrides,cache)}
  return require(name);
 };
 vm.runInNewContext('(function(require,module,exports,document){'+js+'\n})',{console},{filename:file})(localRequire,module,module.exports,document);
 return module.exports;
}
const portalSource=resolve('components/StatementPortal.tsx');
let mounted=false;
const Portal=compile(portalSource,{react:{...React,useEffect:()=>{},useState:()=>[mounted,()=>{}]},'react-dom':{createPortal:realPortal}}).default;
const content=React.createElement('section',null,'report');
assert.equal(Portal({children:content}),null,'SSR does not access an unavailable DOM');
mounted=true;
const portal=Portal({children:content});assert.equal(portal.$$typeof,Symbol.for('react.portal'));assert.equal(portal.containerInfo,body);assert.equal(portal.children,content);
function Boundary(){}
const overrides={react:{...React,useEffect:()=>{},useState:value=>[typeof value==='function'?value():value,()=>{}]},'./StatementPortal':{__esModule:true,default:Boundary}};
const common={date:'2026-11-05',time:'09:15',category:'أعمال المحارة — مصنعيات',party:'جهة تجريبية',description:'اختبار',method:'نقدي',ref:''};
const payment={...common,id:'p',type:'income',amount:10000000},expense={...common,id:'e',type:'expense',amount:4000000,paymentId:'p'};
const Financial=compile('components/FinancialStatement.tsx',overrides).default;
const Payment=compile('components/PaymentStatement.tsx',overrides).default;
for(const report of [Financial({rows:[payment,expense],data:[payment,expense],onClose:()=>{}}),Payment({payment,data:[payment,expense],workItems:[],onClose:()=>{}}),Payment({payment,payments:[payment,{...payment,id:'p2'}],data:[payment,{...payment,id:'p2'},expense],workItems:[],onClose:()=>{}})]){
 assert.equal(report.type,Boundary,'every statement owns its print-safe body portal, independent of its caller');
 assert.match(report.props.children.props.className,/statement-overlay/);
 const html=require('react-dom/server').renderToStaticMarkup(report.props.children);
 assert.match(html,/statement-paper/);assert.match(html,/<table/);assert.match(html,/100,000/);assert.match(html,/معاذ صبري/);
}
console.log('PASS: financial, single-payment and combined statements render outside the hidden app shell, retain tables/totals/credits and remain SSR safe.');

const receipt2={...payment,id:'p2',date:'2026-11-06',description:'دفعة تجريبية ثانية'},hidden={...payment,id:'hidden',date:'2026-11-07'};
const splitExpense={...expense,id:'split',amount:10000000,paymentId:null,paymentAllocations:[{paymentId:payment.id,amount:4000000},{paymentId:receipt2.id,amount:3000000},{paymentId:hidden.id,amount:3000000}]};
const splitReport=Payment({payment,payments:[payment,receipt2],data:[payment,receipt2,hidden,splitExpense],workItems:[],onClose:()=>{}});
const splitHtml=require('react-dom/server').renderToStaticMarkup(splitReport.props.children);
assert.doesNotMatch(splitHtml,/statement-funding-breakdown|الدفعات المموّلة لهذا المصروف/);assert.match(splitHtml,/دفعة تجريبية ثانية/);assert.doesNotMatch(splitHtml,/الدفعة [12]/);assert.match(splitHtml,/40,000/);assert.match(splitHtml,/30,000/);assert.match(splitHtml,/70,000/);assert.doesNotMatch(splitHtml,/BN-hidden/);
const singleReport=Payment({payment,data:[payment,expense],workItems:[],onClose:()=>{}});
assert.doesNotMatch(require('react-dom/server').renderToStaticMarkup(singleReport.props.children),/statement-funding-breakdown/,'funding labels are added only to the requested multi-receipt statement');
console.log('PASS: combined report preserves selected receipt totals and omits per-expense funding descriptions, omits unselected receipts, and preserves the single-receipt layout.');

// Choosing receipt checkboxes computes a live per-item preview before printing.
const pickerOverrides={react:{...React,useState:value=>[Array.isArray(value)?[payment.id,receipt2.id]:value,()=>{}]}};
const Picker=compile('components/CombinedPaymentStatements.tsx',pickerOverrides).default;
const purchase={...expense,id:'purchase',amount:200000,category:'أعمال الكهرباء — مشتريات'};
const picker=Picker({data:[payment,receipt2,hidden,splitExpense,purchase],workItems:['أعمال المحارة','أعمال الكهرباء']});
const pickerHtml=require('react-dom/server').renderToStaticMarkup(picker);
const preview=pickerHtml.split('selected-payment-distribution')[1].split('combined-selection-footer')[0];
assert.match(preview,/أعمال المحارة/);assert.match(preview,/أعمال الكهرباء/);assert.match(preview,/70,000/);assert.match(preview,/2,000/);assert.match(preview,/72,000/);assert.match(preview,/مصنعيات/);assert.match(preview,/مشتريات/);assert.match(pickerHtml,/3. عرض بيان الصرف/);
console.log('PASS: manually chosen receipts produce a live labor/materials preview with exact selected shares and reconciled totals.');

const genericInvoice={...expense,description:'فاتورة مشتريات',category:'أعمال السباكة — مشتريات',amount:2400000};
const Compact=compile('components/CompactEntries.tsx',overrides).default;
const Items=compile('components/OwnerWorkItems.tsx',overrides).default;
for(const view of [Compact({data:[genericInvoice],rows:[genericInvoice],onOpen:()=>{}}),Items({rows:[genericInvoice],names:['أعمال السباكة']})]){
 const html=require('react-dom/server').renderToStaticMarkup(view);
 assert.match(html,/فاتورة مشتريات — أعمال السباكة/);assert.match(html,/24,000/);
}
assert.equal(genericInvoice.description,'فاتورة مشتريات','display labels must not rewrite saved transaction descriptions');
console.log('PASS: invoice labels expose the correct work item in compact lists and owner work-item details, without changing stored descriptions.');

const orderPayment={...payment,description:'دفعة مراجعة الترتيب'},orderExpense={...expense,description:'مصروف مراجعة الترتيب',time:'10:30'};
const orderedReport=Financial({rows:[orderPayment,orderExpense],data:[orderPayment,orderExpense],onClose:()=>{}});
const orderedHtml=require('react-dom/server').renderToStaticMarkup(orderedReport.props.children);
assert.ok(orderedHtml.indexOf('مصروف مراجعة الترتيب')<orderedHtml.indexOf('دفعة مراجعة الترتيب'),'movement PDF puts the same-day expense above its payment');
assert.match(orderedHtml,/movement-statement-table/);assert.match(orderedHtml,/statement-receipt-row/);
console.log('PASS: unified movement statement uses the shared descending ledger order with receipts beneath same-day expenses.');

const OwnerEntryForm=compile('components/EntryForm.tsx',{...overrides,'./ProjectGate':{useProjectIdentity:()=>({id:'legacy-owner',name:'المالك',role:'editor',canAdd:true,canEdit:true})}}).default;
const ownerForm=OwnerEntryForm({initial:{...expense,id:'',version:undefined},data:[payment],workItems:['أعمال المحارة'],expenseOnly:true,onClose:()=>{},onSaved:()=>{}});
const ownerFormHtml=require('react-dom/server').renderToStaticMarkup(ownerForm);
assert.match(ownerFormHtml,/مدفوع قبل الرصيد الافتتاحي — بدون خصم من الرصيد الحالي/);
assert.doesNotMatch(ownerFormHtml,/entry-type-picker|>دفعة واردة<|إضافة دفعة/);
const AdminPreviewForm=compile('components/EntryForm.tsx',{...overrides,'./ProjectGate':{useProjectIdentity:()=>({id:'project-admin',name:'معاذ',role:'admin',canAdd:true,canEdit:true})}}).default;
const previewFormHtml=require('react-dom/server').renderToStaticMarkup(AdminPreviewForm({initial:{...expense,id:''},data:[payment],workItems:['أعمال المحارة'],expenseOnly:true,onClose:()=>{},onSaved:()=>{}}));
assert.doesNotMatch(previewFormHtml,/entry-type-picker/,'owner preview cannot offer receipt creation even when the current account is admin');
console.log('PASS: owner form shows historical-paid option and never offers receipt creation, including admin preview.');

assert.ok(ownerFormHtml.indexOf('بيان المصروف')<ownerFormHtml.indexOf('entry-more'),'expense description is outside the optional details');
assert.match(ownerFormHtml,/<input required="" aria-label="بيان المصروف"/,'owner expense description is required');
assert.match(previewFormHtml,/<input required="" aria-label="بيان المصروف"/,'admin uses the same required expense description');
console.log('PASS: expense description is visible in the main form and required for all accounts.');

assert.ok(!ownerFormHtml.includes("رقم المستند"),"document field is removed from the shared expense form");

for(const identity of [{id:'project-admin',name:'معاذ',role:'admin',canAdd:true,canEdit:true},{id:'legacy-owner',name:'المالك',role:'editor',canAdd:true,canEdit:true},{id:'reader',name:'قارئ',role:'viewer',canAdd:false,canEdit:false}]){
 const Form=compile('components/EntryForm.tsx',{...overrides,'./ProjectGate':{useProjectIdentity:()=>identity}}).default;
 const initial={...expense,id:'',paymentId:null,paymentAllocations:[],category:'رواتب'};
 const html=require('react-dom/server').renderToStaticMarkup(Form({initial,data:[payment],workItems:['رواتب'],onClose:()=>{},onSaved:()=>{}}));
 assert.doesNotMatch(html,/تفاصيل أكتر|<details|payment-funding/);assert.match(html,/مصدر المبلغ/);assert.match(html,/وقت العملية/);assert.doesNotMatch(html,/>مصنعيات<|>أخرى<|رواتب جديدة/);
 const manual=require('react-dom/server').renderToStaticMarkup(Form({initial:{...initial,id:'editing'},data:[payment],workItems:['رواتب'],onClose:()=>{},onSaved:()=>{}}));
 assert.match(manual,/payment-funding/);
}
const categoryReport=Financial({rows:[expense],data:[payment,expense],category:'أعمال المحارة',onClose:()=>{}});
const categoryHtml=require('react-dom/server').renderToStaticMarkup(categoryReport.props.children);
assert.match(categoryHtml,/بيان المصروف|إجمالي المصروفات/);assert.doesNotMatch(categoryHtml,/إجمالي الدفعات|الرصيد الباقي|نوع البيان/);
const salaryHtml=require('react-dom/server').renderToStaticMarkup(Items({rows:[{...expense,category:'رواتب — مصنعيات'},{...expense,id:'salary2',category:'رواتب جديدة — مشتريات'}],names:['رواتب','رواتب جديدة']}));
assert.equal((salaryHtml.match(/<h2>رواتب<\/h2>/g)||[]).length,1);assert.doesNotMatch(salaryHtml,/رواتب جديدة|>مصنعيات<|>مشتريات</);
console.log('PASS: expanded form and funding visibility across roles, salary grouping retains legacy records, expense-only category statement.');
// Round two: structural interface and print checks (no claim of browser/PDF visual QA).
const {partyBalance}=compile('lib/party-balance.ts');
assert.deepEqual(JSON.parse(JSON.stringify(partyBalance([{...expense,type:'due',amount:700000},{...expense,amount:200000}]))),{due:700000,paid:200000,balance:500000,amount:500000,direction:'عليك للجهة'});
assert.equal(partyBalance([{...expense,amount:200000}]).direction,'لك لدى الجهة');assert.equal(partyBalance([]).direction,'الحساب متعادل');
const {availableWorkItems}=compile('lib/categories.ts');assert.ok(!availableWorkItems([{name:'أعمال الكهرباء',deletedAt:'now'}]).includes('أعمال الكهرباء'));assert.ok(availableWorkItems([{name:'رواتب جديدة',deletedAt:null}]).includes('رواتب'));
const longRows=Array.from({length:80},(_,i)=>({...expense,id:'long-'+i,description:'فاتورة شراء خامات وتشوين أعمال الدور الثاني مع بيان عربي طويل واضح '+i,amount:10000+i}));
const longReport=Financial({rows:longRows,data:longRows,category:'بند عربي طويل للاختبار',onClose:()=>{}}),longHtml=require('react-dom/server').renderToStaticMarkup(longReport.props.children);
assert.match(longHtml,/كشف حساب بند · بند عربي طويل للاختبار/);assert.equal((longHtml.match(/<col /g)||[]).length,4);assert.equal((longHtml.match(/فاتورة شراء خامات/g)||[]).length,80);assert.doesNotMatch(longHtml,/إجمالي الدفعات|الرصيد الباقي/);
const Audit=compile('components/AuditTrail.tsx',{react:{...React,useEffect:()=>{},useState:value=>[Array.isArray(value)?[{id:'login-test',entryId:'access:legacy-owner',actorId:'legacy-owner',actorName:'المالك',action:'login',occurredAt:'2026-11-13T10:00:00Z',access:{method:'كلمة مرور الحساب',device:'هاتف',browser:'Chrome',os:'Android',model:'غير متاح'},before:{amount:99999},after:{amount:100} }]:value,()=>{}]}}).default;
const activityHtml=require('react-dom/server').renderToStaticMarkup(Audit());assert.match(activityHtml,/المالك/);assert.match(activityHtml,/Chrome/);assert.match(activityHtml,/Android/);assert.doesNotMatch(activityHtml,/قبل:|بعد:|audit-changes|99,999|التعديلات/);
const Manager=compile('components/CatalogManager.tsx',overrides).default;
const managerHtml=require('react-dom/server').renderToStaticMarkup(Manager({data:[],items:['رواتب'],onChanged:()=>{},onOpen:()=>{}}));
for(const label of ['الجهات','البنود','المواد','الميزانيات','الاتفاقات'])assert.ok(managerHtml.includes(label));
const printCss=readFileSync('app/print.css','utf8'),mobileCss=readFileSync('app/refresh.css','utf8');assert.match(printCss,/\.sidebar,\.mobile-app-header[\s\S]*?display:none!important/);assert.match(printCss,/table-header-group/);assert.match(printCss,/page-break-inside:avoid/);assert.match(printCss,/A4 portrait/);assert.match(mobileCss,/max-width:800px/);assert.match(mobileCss,/min-height:4[4-9]px/);assert.match(mobileCss,/safe-area-inset-bottom/);
assert.doesNotMatch(readFileSync('app/page.tsx','utf8'),/Statistics|analytics|الإحصائيات/);
console.log('PASS: party balance directions, archived defaults, 80-row Arabic expense-only report with four columns, activity without diffs, directory UI, mobile touch targets and print header/page rules. Browser visual QA remains unverified.');
