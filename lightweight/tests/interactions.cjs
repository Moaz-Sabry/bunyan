const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path=require('node:path');
const base=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(base,'dist/index.html'),'utf8');
const code=fs.readFileSync(path.join(base,'dist/app.js'),'utf8');
function parse(html){
 const decode=s=>s.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
 const root={tag:'root',attrs:{},children:[]},stack=[root];
 const voidTags=new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
 for(const match of html.matchAll(/<!--[\s\S]*?-->|<![^>]*>|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)([^>]*?)>|([^<]+)/g)){
  if(match[1]){const tag=match[1].toLowerCase();for(let i=stack.length-1;i>0;i--)if(stack[i].tag===tag){stack.length=i;break}}
  else if(match[2]){const tag=match[2].toLowerCase(),attrs={};for(const a of match[3].matchAll(/([^\s=\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))attrs[a[1]]=decode(a[2]??a[3]??a[4]??'');const node={tag,attrs,children:[]};stack.at(-1).children.push(node);if(!voidTags.has(tag))stack.push(node)}
  else if(match[4])stack.at(-1).children.push(decode(match[4]));
 }
 return root;
}
function makeApp(options={}){
 let doc,listeners={},storage=options.storage||{},downloads=[];
 class Element{
  constructor(node,parent=null){this.tagName=node.tag.toUpperCase();this.attrs=node.attrs;this.parentElement=parent;this.children=node.children.map(c=>typeof c==='string'?c:new Element(c,this));this.style={};this.dataset={};for(let[k,v]of Object.entries(this.attrs))if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=v;this.classList={add:()=>{},remove:()=>{},toggle:()=>{}};}
  get id(){return this.attrs.id||''} get hidden(){return Object.hasOwn(this.attrs,'hidden')}set hidden(v){if(v)this.attrs.hidden='';else delete this.attrs.hidden}
  get value(){if(Object.hasOwn(this,'_value'))return this._value;if(this.tagName==='SELECT'){const ops=this.querySelectorAll('option');return(ops.find(o=>Object.hasOwn(o.attrs,'selected'))||ops[0]||{attrs:{}}).attrs.value||''}return this.attrs.value||''}set value(v){this._value=String(v)}
  get textContent(){return this.children.map(c=>typeof c==='string'?c:c.textContent).join('')}set textContent(v){this.children=[String(v)]}
  get innerHTML(){return this._html||this.textContent}set innerHTML(v){this._html=v;this.children=parse(v).children.map(c=>typeof c==='string'?c:new Element(c,this))}
  matches(selector){return selector.split(',').some(sel=>{sel=sel.trim();if(sel==='nav')return this.tagName==='NAV';if(sel.startsWith('#'))return this.id===sel.slice(1);const m=sel.match(/^(\w+)?(?:\[([^=\]]+)(?:="([^"]*)")?\])?$/);return m&&(!m[1]||this.tagName===m[1].toUpperCase())&&(!m[2]||Object.hasOwn(this.attrs,m[2])&&(m[3]===undefined||this.attrs[m[2]]===m[3]))})}
  querySelectorAll(sel){let out=[];for(let c of this.children)if(typeof c!=='string'){if(c.matches(sel))out.push(c);out.push(...c.querySelectorAll(sel))}return out}
  querySelector(sel){return this.querySelectorAll(sel)[0]||null}closest(sel){return this.matches(sel)?this:this.parentElement?.closest(sel)||null}
  setAttribute(k,v){this.attrs[k]=v}removeAttribute(k){delete this.attrs[k]}focus(){doc.activeElement=this}reportValidity(){return true}
  click(){if(this.tagName==='A'){downloads.push(this.download);return}emit('click',this)}appendChild(c){this.children.push(c);c.parentElement=this}remove(){this.parentElement.children=this.parentElement.children.filter(c=>c!==this)}
 }
 const root=new Element(parse(html));
 doc={getElementById:id=>root.querySelector('#'+id),querySelectorAll:s=>root.querySelectorAll(s),createElement:tag=>new Element({tag,attrs:{},children:[]}),addEventListener:(type,fn)=>(listeners[type]??=[]).push(fn),contains:el=>root===el||root.querySelectorAll(el.tagName).includes(el),body:root.querySelector('body')};
 const formValues=form=>new Map(form.querySelectorAll('input,select').map(i=>[i.attrs.name,i.value]));
 const ctx={document:doc,Date,Intl,console,Blob,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},setTimeout:()=>1,clearTimeout(){},FormData:class{constructor(form){this.data=formValues(form)}get(k){return this.data.get(k)}},localStorage:{getItem(k){if(options.storageDenied)throw Error('SecurityError');return storage[k]||null},setItem(k,v){if(options.storageDenied)throw Error('SecurityError');storage[k]=v}}};
 // No crypto or dialog implementation: verify local file fallbacks do not need either.
 vm.createContext(ctx);vm.runInContext(code,ctx);
 function emit(type,target,extra={}){for(let f of listeners[type]||[])f({target,preventDefault(){},...extra})}
 function click(selector){let element=root.querySelector(selector);assert(element,`missing ${selector}`);element.click()}
 function fill(values){for(let[name,value]of Object.entries(values)){const el=doc.getElementById('field-'+name);assert(el,`missing field ${name}`);el.value=value}}
 function submit(id='entryForm'){const form=doc.getElementById(id);assert(form);emit('submit',form)}
 function data(){return JSON.parse(storage['binaa-ledger-v1'])}
 return{doc,root,emit,click,fill,submit,data,storage,downloads};
}
function run(){
 let a=makeApp();assert(a.doc.getElementById('bootNotice').hidden);assert(a.doc.getElementById('modal').hidden);
 for(const p of ['expenses','payments','items','reports','settings','overview']){a.click(`[data-page="${p}"]`);assert.equal(a.doc.getElementById('pageTitle').textContent,{expenses:'المصاريف',payments:'الدفعات والمستحقات',items:'بنود البناء',reports:'التقارير والنسخ الاحتياطي',settings:'إعدادات المشروع',overview:'نظرة عامة'}[p])}
 a.click('[data-action="item"]');assert.equal(a.doc.getElementById('modal').hidden,false);a.fill({name:'الخرسانة',budget:1000,progress:30});a.submit();assert(a.doc.getElementById('modal').hidden);assert.equal(a.data().items[0].name,'الخرسانة');
 const item=a.data().items[0].id;
 a.click('[data-action="expense"]');a.fill({description:'حديد',amount:200,item,party:'مورد الحديد',date:'2026-11-15'});a.submit();assert.equal(a.data().expenses[0].amount,200);
 a.click('[data-action="payment"]');a.fill({description:'دفعة المقاول',amount:300,item,party:'المقاول',date:'2026-11-20',status:'pending'});a.submit();assert.equal(a.data().payments[0].status,'pending');
 a.click('[data-page="payments"]');a.click('[data-action="settle"]');a.submit();assert.equal(a.data().payments[0].status,'paid');assert.match(a.data().payments[0].paidDate,/^\d{4}-\d{2}-\d{2}$/);
 a.click('[data-action="edit"]');a.fill({amount:350});a.submit();assert.equal(a.data().payments[0].amount,350);
 a.click('[data-page="items"]');a.click('[data-action="deleteItem"]');assert(a.doc.getElementById('modal').hidden);assert.equal(a.data().items.length,1);
 a.click('[data-action="editItem"]');a.fill({progress:50});a.submit();assert.equal(a.data().items[0].progress,50);
 a.click('[data-page="settings"]');a.fill({name:'برج النور',currency:'ج.م',budget:2000});a.submit('settingsForm');assert.equal(a.data().name,'برج النور');
 a.click('[data-page="expenses"]');a.doc.getElementById('search').value='لا يوجد';a.emit('input',a.doc.getElementById('search'));assert.match(a.doc.getElementById('recordsTable').textContent,/لا توجد/);
 a.click('[data-page="reports"]');a.click('[data-action="backup"]');a.click('[data-action="csv"]');assert.equal(a.downloads.length,2);
 a.click('[data-page="expenses"]');a.click('[data-action="delete"]');a.click('[data-action="close"]');assert.equal(a.data().expenses.length,1);a.click('[data-action="delete"]');a.submit();assert.equal(a.data().expenses.length,0);
 a.click('[data-page="payments"]');a.click('[data-action="delete"]');a.submit();a.click('[data-page="items"]');a.click('[data-action="deleteItem"]');a.submit();assert.equal(a.data().items.length,0);
 let reloaded=makeApp({storage:a.storage});assert.equal(reloaded.doc.getElementById('projectName').textContent,'برج النور');
 const locked=makeApp({storageDenied:true});locked.click('[data-action="item"]');locked.fill({name:'مباني',budget:0,progress:0});locked.submit();assert(locked.doc.getElementById('modal').hidden);assert.equal(locked.doc.getElementById('notice').hidden,false);locked.click('[data-page="items"]');assert.match(locked.doc.getElementById('view').textContent,/مباني/);
 const malformed={'binaa-ledger-v1':'{"broken":true}'};const invalid=makeApp({storage:malformed});assert.equal(invalid.doc.getElementById('notice').hidden,false);invalid.click('[data-action="item"]');invalid.fill({name:'بند',budget:0,progress:0});invalid.submit();assert.equal(malformed['binaa-ledger-v1'],'{"broken":true}');
 console.log('PASS: navigation, modal open/close, item CRUD, expenses, payment edit/settlement/delete, filtering, settings, export, reload, unavailable storage, missing crypto, invalid-data preservation.');
}
run();
