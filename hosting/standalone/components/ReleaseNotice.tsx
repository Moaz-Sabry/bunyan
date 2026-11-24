'use client';
/* eslint-disable @next/next/no-img-element -- fixed local comparison screenshots preserve their original framing */
import {useEffect,useRef,useState} from 'react';
import {Check,CheckCircle2,Sparkles,X} from 'lucide-react';
import BrandMark from './BrandMark';
import {releaseNotice} from '../lib/release-notice';
import {useAppLayerBack} from '../lib/use-app-navigation';

type Claim={promise:Promise<boolean>,delivered:boolean};
// Shared only in this browser's client runtime. The database is authoritative;
// this cache merely shares an in-flight request across React remounts.
const claims=new Map<string,Claim>();
function claimFor(userId:string){
 const key=releaseNotice.id+':'+userId;
 let claim=claims.get(key);
 if(!claim){
  claim={delivered:false,promise:fetch('/api/release-notice',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({releaseId:releaseNotice.id})})
   .then(async r=>{if(!r.ok)throw Error('notice unavailable');const result=await r.json();return result.show===true&&result.releaseId===releaseNotice.id})
   .catch(()=>{claims.delete(key);return false})};
  claims.set(key,claim);
 }
 return claim;
}

function Comparison({item}:{item:typeof releaseNotice.comparisons[number]}){
 const [side,setSide]=useState<'before'|'after'>('after');
 return <section className="release-comparison" aria-labelledby={'release-'+item.id}>
  <h3 id={'release-'+item.id}>{item.title}</h3>
  <div className="release-comparison-tabs" role="group" aria-label={'مقارنة '+item.title}>
   <button type="button" aria-pressed={side==='before'} onClick={()=>setSide('before')}>قبل</button>
   <button type="button" aria-pressed={side==='after'} onClick={()=>setSide('after')}>بعد</button>
  </div>
  <div className="release-comparison-pair">{(['before','after'] as const).map(value=><figure key={value} data-active={side===value}>
   <figcaption>{value==='before'?'قبل التحديث':'بعد التحديث'}</figcaption>
   <div className="release-comparison-shot"><img src={item[value]} alt={item.alt+(value==='before'?' قبل التحديث':' بعد التحديث')} width={320} height={740} loading="lazy"/></div>
  </figure>)}</div>
 </section>;
}

export default function ReleaseNotice({userId}:{userId:string}){
 const [visible,setVisible]=useState(false),dialog=useRef<HTMLDialogElement>(null);
 useAppLayerBack(()=>setVisible(false),visible);
 useEffect(()=>{
  let active=true;const claim=claimFor(userId);
  void claim.promise.then(show=>{if(active&&show&&!claim.delivered){claim.delivered=true;setVisible(true)}});
  return()=>{active=false};
 },[userId]);
 useEffect(()=>{
  const el=dialog.current;if(!visible||!el)return;
  const previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
  el.showModal();return()=>{if(el.open)el.close();document.body.style.overflow=previousOverflow};
 },[visible]);
 if(!visible)return null;
 return <dialog ref={dialog} className="release-notice" aria-labelledby="release-notice-title" aria-describedby="release-notice-intro" onCancel={e=>{e.preventDefault();setVisible(false)}} onClick={e=>{if(e.target===e.currentTarget)setVisible(false)}}>
  <div className="release-notice-scroll">
   <header className="release-notice-head"><BrandMark/><div><span className="release-notice-kicker"><Sparkles size={15}/>الجديد في بُنيان</span><h2 id="release-notice-title">{releaseNotice.title}</h2></div><button type="button" className="release-notice-close" aria-label="إغلاق نشرة التحديثات" onClick={()=>setVisible(false)}><X size={20}/></button></header>
   <div className="release-notice-body"><p id="release-notice-intro">{releaseNotice.intro}</p><ul className="release-notice-highlights">{releaseNotice.highlights.map(text=><li key={text}><CheckCircle2 size={18}/><span>{text}</span></li>)}</ul>
    <p className="release-notice-example">الصور توضيحية ببيانات تجريبية.</p>
    {releaseNotice.comparisons.map(item=><Comparison key={item.id} item={item}/>)}
   </div>
   <footer className="release-notice-footer"><p>هذه النشرة تظهر مرة واحدة لحسابك.</p><button type="button" className="primary" onClick={()=>setVisible(false)}><Check size={18}/>تمام، شفت التحديثات</button></footer>
  </div>
 </dialog>;
}
