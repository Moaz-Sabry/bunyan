'use client';
import {useEffect,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';

/** Reports must live outside the application shell, which print CSS hides. */
export default function StatementPortal({children}:{children:ReactNode}){
 const [mounted,setMounted]=useState(false);
 useEffect(()=>{setMounted(true)},[]);
 return mounted?createPortal(children,document.body):null;
}
