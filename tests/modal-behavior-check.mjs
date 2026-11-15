import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';

// Execute the actual hook with a small React/DOM harness, without a browser or React dependencies.
let current;
const react={
 useRef(value){const i=current.cursor++;return current.refs[i]??(current.refs[i]={current:value})},
 useEffect(effect){if(!current.mounted)current.effects.push(effect)},
};
let source=stripTypeScriptTypes(readFileSync(new URL('../hooks/use-modal.ts',import.meta.url),'utf8'));
source=source.replace(/import\s*\{[^}]+\}\s*from\s*['"]react['"];?/, 'const {useEffect,useRef}=react;').replace('export function useModal','function useModal');
const context=vm.createContext({react});
vm.runInContext(source+'\nglobalThis.useModal=useModal;',context);
const useModal=context.useModal;
function environment(){
 const listeners=new Set();
 const doc={activeElement:null,addEventListener(type,fn){if(type==='keydown')listeners.add(fn)},removeEventListener(type,fn){if(type==='keydown')listeners.delete(fn)},createElement(tag){return element(tag)}};
 function element(tag='button'){
  const attrs=new Map(),handlers=new Map();
  return {tagName:tag.toUpperCase(),ownerDocument:doc,style:{},controls:[],isConnected:true,hidden:false,open:false,
   setAttribute(name,value){attrs.set(name,value);if(name==='open')this.open=true},
   getAttribute(name){return attrs.get(name)??null},hasAttribute(name){return attrs.has(name)},removeAttribute(name){attrs.delete(name);if(name==='open')this.open=false},
   querySelector(){return this.controls.find(c=>c.hasAttribute('autofocus'))||null},querySelectorAll(){return this.controls},
   getClientRects(){return this.hidden?[]:[{}]},contains(value){return value===this||this.controls.includes(value)},focus(){doc.activeElement=this},
   addEventListener(type,fn){handlers.set(type,fn)},removeEventListener(type,fn){if(handlers.get(type)===fn)handlers.delete(type)},
   appendChild(child){this.children.push(child);child.parent=this},remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);this.isConnected=false},
   click(){handlers.get('click')?.()},children:[],
  };
 }
 doc.body=element('body');doc.body.style.overflow='auto';
 const launcher=element();doc.activeElement=launcher;
 function emit(key,shiftKey=false){const event={key,shiftKey,prevented:false,preventDefault(){this.prevented=true}};for(const fn of listeners)fn(event);return event}
 return {doc,element,launcher,emit,listeners};
}
function component(node,callback,disabled=false){
 const state={refs:[],effects:[],cursor:0,mounted:false},ref={current:node};
 function render(nextCallback=callback,nextDisabled=disabled){state.cursor=0;current=state;useModal(ref,nextCallback,nextDisabled)}
 render();state.mounted=true;const cleanup=state.effects[0]();
 return {render,unmount:cleanup};
}
{
 const env=environment(),dialog=env.element('dialog'),first=env.element(),last=env.element();let shown=0,closed=0,requested=0;
 dialog.controls=[first,last];dialog.showModal=()=>{shown++;dialog.open=true};dialog.close=()=>{closed++;dialog.open=false};
 const ui=component(dialog,()=>requested++);
 assert.equal(shown,1);assert.equal(env.doc.body.style.overflow,'hidden');assert.equal(env.doc.activeElement,first);
 last.focus();assert(env.emit('Tab').prevented);assert.equal(env.doc.activeElement,first);
 first.focus();assert(env.emit('Tab',true).prevented);assert.equal(env.doc.activeElement,last);
 assert(env.emit('Escape').prevented);assert.equal(requested,1);
 ui.unmount();assert.equal(closed,1);assert.equal(env.doc.body.style.overflow,'auto');assert.equal(env.doc.activeElement,env.launcher);assert.equal(env.listeners.size,0);
}
for(const nativeMode of ['missing','throws']){
 const env=environment(),dialog=env.element('dialog'),input=env.element('input');let requested=0;
 input.setAttribute('autofocus','');dialog.controls=[input];
 if(nativeMode==='throws')dialog.showModal=()=>{throw Error('Unsupported dialog')};
 const ui=component(dialog,()=>requested++);
 assert(dialog.open);assert.equal(dialog.getAttribute('data-modal-fallback'),'true');assert.equal(dialog.getAttribute('role'),'dialog');assert.equal(dialog.getAttribute('aria-modal'),'true');
 assert.equal(env.doc.activeElement,input);assert.equal(env.doc.body.children.length,1);
 env.doc.body.children[0].click();assert.equal(requested,1);
 ui.unmount();assert.equal(env.doc.body.children.length,0);assert.equal(dialog.open,false);assert.equal(dialog.hasAttribute('data-modal-fallback'),false);assert.equal(env.doc.body.style.overflow,'auto');
}
{
 const env=environment(),custom=env.element('section');let oldCalls=0,newCalls=0;
 const ui=component(custom,()=>oldCalls++,true);
 assert.equal(env.doc.body.children.length,0);assert.equal(env.doc.activeElement,custom);
 assert(env.emit('Escape').prevented);assert.equal(oldCalls,0);
 ui.render(()=>newCalls++,false);env.emit('Escape');assert.equal(newCalls,1);assert.equal(oldCalls,0);
 assert(env.emit('Tab').prevented);assert.equal(env.doc.activeElement,custom);
 ui.unmount();assert.equal(env.doc.body.style.overflow,'auto');
}
{
 const env=environment(),outer=env.element('section'),inner=env.element('section'),outerButton=env.element();let outerClosed=0,innerClosed=0;
 outer.controls=[outerButton];const a=component(outer,()=>outerClosed++),b=component(inner,()=>innerClosed++);
 env.emit('Escape');assert.equal(innerClosed,1);assert.equal(outerClosed,0);
 b.unmount();assert.equal(env.doc.body.style.overflow,'hidden');assert.equal(env.doc.activeElement,outerButton);
 env.emit('Escape');assert.equal(outerClosed,1);a.unmount();assert.equal(env.doc.body.style.overflow,'auto');
}
console.log('PASS: actual useModal native open/close, unsupported/throwing dialog fallback, autofocus, focus trap/restore, Escape, disabled save state, fresh callbacks, nested dialogs, scroll restoration and cleanup.');
