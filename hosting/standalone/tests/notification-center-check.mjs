import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import ts from 'typescript';

const mocks={
 react:`export const useState=(...a)=>globalThis.__bellUI.useState(...a),useRef=(...a)=>globalThis.__bellUI.useRef(...a),useEffect=(...a)=>globalThis.__bellUI.useEffect(...a),useId=()=>'bell-test';`,
 'react-dom':`export const createPortal=children=>children;`,
 './PushSettings':`export default function Settings(){return null} export async function syncExistingPush(){}`,
 './ProjectGate':`export const useProjectIdentity=()=>({id:globalThis.__bellUI.userId});`,
 '../lib/use-app-navigation':`export const useAppLayerBack=(close,enabled)=>{globalThis.__bellUI.back=enabled?close:null};`,
 '../lib/use-notification-feed':`export const useNotificationFeed=()=>globalThis.__bellUI.feed;export const refreshNotificationFeed=async()=>{};export const updateNotificationState=async(userId,action,id,ids)=>{const state=globalThis.__bellUI;state.actions.push({userId,action,id,ids});if(action==='dismiss-many')state.feed={...state.feed,items:state.feed.items.filter(item=>!ids.includes(item.id))}};`,
 '../lib/accounts':`export const formatMoney=amount=>String(amount/100);`,
 '../lib/balance-alert':`export const isLowBalance=()=>false;`,
};
registerHooks({
 resolve(specifier,context,next){if(context.parentURL?.endsWith('/NotificationCenter.tsx')&&mocks[specifier])return {url:'data:text/javascript,'+encodeURIComponent(mocks[specifier]),shortCircuit:true};return next(specifier,context)},
 load(url,context,next){if(url.endsWith('/NotificationCenter.tsx'))return {format:'module',source:ts.transpileModule(readFileSync(new URL(url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText,shortCircuit:true};return next(url,context)},
});
const {default:Center}=await import('../components/NotificationCenter.tsx');
const previousDocument=globalThis.document,listeners=new Map();let assertions=0;
globalThis.document={body:{style:{}},documentElement:{style:{}},activeElement:{focus(){}},getElementById:()=>null,addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name)};
function setup(userId,items){
 const state={userId,slots:[],cursor:0,pending:[],actions:[],opened:[],feed:{items,loaded:true,error:'',available:false,publicKey:''}};
 state.useState=initial=>{const slot=state.cursor++;if(!(slot in state.slots))state.slots[slot]=initial;return [state.slots[slot],value=>state.slots[slot]=typeof value==='function'?value(state.slots[slot]):value]};
 state.useRef=initial=>{const slot=state.cursor++;return state.slots[slot]??=( {current:initial})};
 state.useEffect=(fn,deps)=>{const slot=state.cursor++,previous=state.slots[slot];if(!deps||!previous||deps.some((value,i)=>value!==previous.deps?.[i]))state.pending.push(()=>{previous?.cleanup?.();state.slots[slot]={deps,cleanup:fn()}})};
 globalThis.__bellUI=state;return state;
}
function render(state){state.cursor=0;state.pending=[];const tree=Center({balance:1000000,ready:true,onRefresh(){},onOpenEntry:id=>state.opened.push(id)});for(const effect of state.pending)effect();return tree}
function all(node,predicate){if(Array.isArray(node))return node.flatMap(child=>all(child,predicate));if(node==null)return [];return [...(predicate(node)?[node]:[]),...all(node.props?.children,predicate)]}
const button=(tree,label)=>all(tree,node=>node.type==='button'&&node.props['aria-label']===label)[0];
const notices=()=>[1,2].map(n=>({id:'entry:'+n,entryId:String(n),type:'income',title:'دفعة واردة',description:'اختبار '+n,amount:10000,balanceAfter:100000,read:false,dismissed:false}));
try{
 for(const userId of ['admin-test','owner-test'])for(const exit of ['X','Escape','Back','outside']){
  const state=setup(userId,notices());let tree=render(state);
  button(tree,'تنبيهات المشروع').props.onClick();tree=render(state);
  assert.equal(state.actions.length,0,'Opening the bell alone does not discard notices');assertions++;
  assert.equal(all(tree,node=>node.props?.className==='notification-row-actions').length,0,'No individual read or hide buttons');assertions++;
  const mark=all(tree,node=>node.props?.className==='text-button notification-mark-all');assert.equal(mark.length,1,'Exactly one read-all action in the header');assertions++;
  assert.equal(all(mark[0],node=>node==='تمييز الكل كمقروء').length,1);assertions++;
  assert.equal(all(tree,node=>typeof node==='string'&&/الإشعارات المخفية|استعادة الكل/.test(node)).length,0,'No hidden-notifications section');assertions++;
  if(exit==='X')button(tree,'إغلاق التنبيهات').props.onClick();
  if(exit==='Escape')listeners.get('keydown')({key:'Escape'});
  if(exit==='Back')state.back();
  if(exit==='outside'){const backdrop=all(tree,node=>node.props?.className==='modal-backdrop notification-backdrop')[0],target={};backdrop.props.onClick({target,currentTarget:target})}
  await Promise.resolve();await Promise.resolve();tree=render(state);
  assert.deepEqual(state.actions,[{userId,action:'dismiss-many',id:undefined,ids:['entry:1','entry:2']}],'Every bell exit clears exactly its loaded notice IDs');assertions++;
  assert.deepEqual(state.opened,[],'No operation details are needed');assertions++;
  button(tree,'تنبيهات المشروع').props.onClick();tree=render(state);
  assert.equal(all(tree,node=>node==='لا توجد إشعارات').length,1,'Reopening shows an empty inbox');assertions++;
 }
 const manual=setup('owner-test',notices());let manualTree=render(manual);button(manualTree,'تنبيهات المشروع').props.onClick();manualTree=render(manual);all(manualTree,node=>node.props?.className==='text-button notification-mark-all')[0].props.onClick();await Promise.resolve();assert.equal(manual.actions[0].action,'read-all','Header action marks all read');assertions++;
 const state=setup('owner-test',notices());state.feed.error='تعذر التحميل';let tree=render(state);button(tree,'تنبيهات المشروع').props.onClick();tree=render(state);button(tree,'إغلاق التنبيهات').props.onClick();assert.equal(state.actions.length,0,'Failed loading cannot discard unseen notifications');assertions++;
 console.log('PASS: '+assertions+' bell-open/close controls and notification visibility checks.');
}finally{delete globalThis.__bellUI;if(previousDocument===undefined)delete globalThis.document;else globalThis.document=previousDocument}
