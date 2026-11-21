'use client';
import {useEffect,useState,type ReactNode} from 'react';
import {useAppLayerBack} from '../lib/use-app-navigation';
import {createPortal} from 'react-dom';
let reportCount=0,previousOverflow='';
/** In-app report overlay in the same document, with close and Back support. */
export default function StatementPortal({children,onClose}:{children:ReactNode,onClose?:()=>void}){
 const [mounted,setMounted]=useState(false);useAppLayerBack(()=>onClose?.());
 useEffect(()=>{setMounted(true);if(reportCount++===0){previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden'}const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'&&onClose){e.preventDefault();e.stopImmediatePropagation();onClose()}};window.addEventListener('keydown',escape);return()=>{window.removeEventListener('keydown',escape);if(--reportCount===0)document.body.style.overflow=previousOverflow}},[onClose]);
 return mounted?createPortal(children,document.body):null;
}
