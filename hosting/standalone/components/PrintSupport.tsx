'use client';
import {useEffect} from 'react';

export default function PrintSupport(){
 useEffect(()=>{
  let opened:HTMLDetailsElement[]=[];
  let active=false;
  const before=()=>{
   if(active)return;
   active=true;
   opened=Array.from(document.querySelectorAll<HTMLDetailsElement>('.owner-item-details:not([open])'));
   opened.forEach(item=>{item.open=true});
  };
  const after=()=>{opened.forEach(item=>{item.open=false});opened=[];active=false};
  window.addEventListener('beforeprint',before);
  window.addEventListener('afterprint',after);
  return()=>{after();window.removeEventListener('beforeprint',before);window.removeEventListener('afterprint',after)};
 },[]);
 return null;
}
