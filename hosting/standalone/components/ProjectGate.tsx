'use client';
import {useEffect,useState,createContext,useContext} from 'react';
import {RefreshCw} from 'lucide-react';
import {useDevicePresence} from '../lib/use-device-presence';
import BrandMark from './BrandMark';
import Credit from './Credit';
import ViewerLogin from './ViewerLogin';
import type {ProjectIdentity,ProjectRole} from '../lib/project-role';
export const ProjectRoleContext=createContext<ProjectRole>('viewer');
const IdentityContext=createContext<ProjectIdentity>({id:'',name:'',role:'viewer',canAdd:false,canEdit:false});
export const useProjectRole=()=>useContext(ProjectRoleContext);
export const useProjectIdentity=()=>useContext(IdentityContext);
const RefreshIdentityContext=createContext<()=>Promise<void>>(async()=>{});
export const useRefreshProjectIdentity=()=>useContext(RefreshIdentityContext);
export default function ProjectGate({children}:{children:React.ReactNode}){
 const [state,setState]=useState<{unlocked:boolean,role:ProjectRole|null,identity:ProjectIdentity|null}|null>(null),[error,setError]=useState('');
 useDevicePresence(state?.unlocked?state.identity?.id||null:null);
 async function status(){setError('');try{const r=await fetch('/api/project/access');if(!r.ok)throw Error();setState(await r.json())}catch{setError('تعذر الاتصال بالمشروع. أعد المحاولة.')}}
 useEffect(()=>{void status();const update=()=>{if(document.visibilityState==='visible')void status()};const timer=setInterval(update,30000);window.addEventListener('focus',update);return()=>{clearInterval(timer);window.removeEventListener('focus',update)}},[]);
 if(state?.unlocked&&state.identity)return <ProjectRoleContext.Provider value={state.role||'viewer'}><IdentityContext.Provider value={state.identity}><RefreshIdentityContext.Provider value={status}>{children}</RefreshIdentityContext.Provider></IdentityContext.Provider></ProjectRoleContext.Provider>;
 if(state)return <ViewerLogin onSuccess={status}/>;
 return <main className="viewer-login-page"><section className="viewer-login-card"><div className="viewer-login-brand"><BrandMark/><small>أعمال برج العاصمة</small></div>{error?<><p className="gate-error" role="alert">{error}</p><button className="secondary" onClick={status}><RefreshCw size={16}/>إعادة المحاولة</button></>:<p>جاري التحميل…</p>}<div className="modal-credit"><Credit/></div></section></main>
}
