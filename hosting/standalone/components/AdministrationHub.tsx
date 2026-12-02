'use client';
import {History,LockKeyhole,Monitor,Users} from 'lucide-react';
import UserManagement from './UserManagement';
import AccountDevices from './AccountDevices';
import AuditTrail from './AuditTrail';
import SecuritySettings from './SecuritySettings';
import {useProjectRole} from './ProjectGate';

const sections=[
 {id:'users',label:'الحسابات',icon:Users,help:'أضف حسابات المستخدمين وعدّل صلاحيات كل حساب.'},
 {id:'devices',label:'الأجهزة والدخول',icon:Monitor,help:'راجع الأجهزة وآخر دخول وحالة البصمة والإشعارات.'},
 {id:'audit',label:'سجل النشاط',icon:History,help:'تابع عمليات الدخول والتغييرات المسجّلة باسم كل حساب.'},
 {id:'security',label:'الأمان',icon:LockKeyhole,help:'غيّر كلمة مرور الإدارة وألغِ الجلسات الأخرى عند الحاجة.'},
] as const;
export type AdministrationSection=typeof sections[number]['id'];
export function isAdministrationSection(value:string){return value==='administration'||sections.some(section=>section.id===value);}

export default function AdministrationHub({section,onSectionChange}:{section:string,onSectionChange:(section:AdministrationSection)=>void}){
 const role=useProjectRole();
 const active=sections.find(item=>item.id===section)||sections[0];
 if(role!=='admin')return <p role="alert">هذا القسم متاح لإدارة المشروع فقط.</p>;
 return <section className="administration-hub" aria-label="الإدارة والأمان">
  <nav className="administration-tabs" aria-label="أقسام الإدارة والأمان">{sections.map(({id,label,icon:Icon})=><button type="button" key={id} aria-current={active.id===id?'page':undefined} className={active.id===id?'is-selected':''} onClick={()=>onSectionChange(id)}><Icon size={18}/><span>{label}</span></button>)}</nav>
  <p className="administration-help">{active.help}</p>
  <div className="administration-content" key={active.id}>
   {active.id==='users'?<UserManagement/>:active.id==='devices'?<AccountDevices/>:active.id==='audit'?<section className="panel administration-audit"><AuditTrail/></section>:<SecuritySettings embedded/>}
  </div>
 </section>;
}
