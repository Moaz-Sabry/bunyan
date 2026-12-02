'use client';
import type {ReactNode} from 'react';
import {Menu,UserRound,type LucideIcon} from 'lucide-react';
import BrandMark from './BrandMark';
export type WorkspaceNavItem={id:string;label:string;icon:LucideIcon;desktopOnly?:boolean};
type Props={items:WorkspaceNavItem[];activeId:string;onNavigate:(id:string)=>void;onProfile:()=>void;onMore:()=>void;name:string;children?:ReactNode};
export default function WorkspaceHeader({items,activeId,onNavigate,onProfile,onMore,name,children}:Props){
 return <header className="clarity-header"><div className="clarity-header-inner">
  <button type="button" className="clarity-brand" onClick={()=>onNavigate(items[0]?.id||'home')} aria-label="الصفحة الرئيسية"><BrandMark/><span className="clarity-project"><small>المساحة المالية للمشروع</small><strong>أعمال برج العاصمة</strong></span></button>
  <nav className="clarity-nav" aria-label="أقسام المشروع">{items.map(({id,label,icon:Icon,desktopOnly})=><button type="button" key={id} className={(activeId===id?'active ':'')+(desktopOnly?'clarity-desktop-only':'')} aria-current={activeId===id?'page':undefined} onClick={()=>onNavigate(id)}><Icon size={19}/><span>{label}</span></button>)}</nav>
  <div className="clarity-header-tools">{children}<button type="button" className="clarity-profile" onClick={onProfile} aria-label="فتح الملف الشخصي"><UserRound size={20}/><span>{name}</span></button><button type="button" className="clarity-more" onClick={onMore} aria-label="المزيد"><Menu size={21}/><span>المزيد</span></button></div>
 </div></header>;
}
