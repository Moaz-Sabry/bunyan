'use client';
import {useEffect,useRef,type RefObject} from 'react';

const modalStack:HTMLElement[]=[];
let previousOverflow='';

/** Shared keyboard, focus and scroll behavior for native and custom dialogs. */
export function useModal(ref:RefObject<HTMLElement|null>,onClose:()=>void,disabled=false){
 const latest=useRef({onClose,disabled});
 latest.current={onClose,disabled};
 useEffect(()=>{
  const node=ref.current;
  if(!node)return;
  const doc=node.ownerDocument,body=doc.body;
  const previousFocus=doc.activeElement as HTMLElement|null;
  const native=node.tagName==='DIALOG';
  let backdrop:HTMLElement|null=null;
  const isTop=()=>modalStack[modalStack.length-1]===node;
  const close=()=>{if(isTop()&&!latest.current.disabled)latest.current.onClose()};
  if(native){
   const dialog=node as HTMLDialogElement;
   try{
    if(typeof dialog.showModal!=='function')throw new Error('Native dialog unavailable');
    if(!dialog.open)dialog.showModal();
   }catch{
    node.setAttribute('open','');
    node.setAttribute('role','dialog');
    node.setAttribute('aria-modal','true');
    node.setAttribute('data-modal-fallback','true');
    backdrop=doc.createElement('div');
    backdrop.className='modal-compat-backdrop';
    backdrop.setAttribute('aria-hidden','true');
    backdrop.addEventListener('click',close);
    body.appendChild(backdrop);
   }
  }
  if(!modalStack.length){previousOverflow=body.style.overflow;body.style.overflow='hidden'}
  modalStack.push(node);
  const focusable=()=>Array.from(node.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(el=>!el.hidden&&el.getAttribute('aria-hidden')!=='true'&&el.getClientRects().length>0);
  if(!node.hasAttribute('tabindex'))node.setAttribute('tabindex','-1');
  const initial=node.querySelector<HTMLElement>('[autofocus]')||focusable()[0]||node;
  initial.focus();
  const keydown=(event:KeyboardEvent)=>{
   if(!isTop())return;
   if(event.key==='Escape'){event.preventDefault();close();return}
   if(event.key!=='Tab')return;
   const controls=focusable(),first=controls[0],last=controls[controls.length-1];
   if(!first){event.preventDefault();node.focus();return}
   if(!node.contains(doc.activeElement)){event.preventDefault();(event.shiftKey?last:first).focus();return}
   if(event.shiftKey&&(doc.activeElement===first||doc.activeElement===node)){event.preventDefault();last.focus()}
   else if(!event.shiftKey&&(doc.activeElement===last||doc.activeElement===node)){event.preventDefault();first.focus()}
  };
  doc.addEventListener('keydown',keydown,true);
  return()=>{
   doc.removeEventListener('keydown',keydown,true);
   const index=modalStack.lastIndexOf(node);
   if(index!==-1)modalStack.splice(index,1);
   if(!modalStack.length)body.style.overflow=previousOverflow;
   backdrop?.removeEventListener('click',close);
   backdrop?.remove();
   if(native){
    const dialog=node as HTMLDialogElement;
    try{if(dialog.open&&typeof dialog.close==='function')dialog.close()}catch{}
    node.removeAttribute('open');
    node.removeAttribute('data-modal-fallback');
   }
   if(previousFocus?.isConnected&&(!modalStack.length||modalStack[modalStack.length-1].contains(previousFocus)))previousFocus.focus();
  };
 },[ref]);
}
