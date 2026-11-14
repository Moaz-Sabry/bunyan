import {projectRole,projectSession} from './project-role';
import {getDb} from '../db';
import {projectLock} from '../db/schema';
import {eq} from 'drizzle-orm';
export {cookieName,randomToken,digest,hashPassword,sessionCookie,cookieValue,equalHash} from './auth-crypto';
export async function lockConfig(){return (await getDb().select().from(projectLock).where(eq(projectLock.id,1)))[0]}
export async function projectUnlocked(request:Request){
 const role=await projectRole(request),session=await projectSession(request);if(!role||!session)return false;
 if(session.userId)return true;
 if(session.role==='viewer'||session.role==='admin_user')return true;
 return session.role==='admin'&&!!await lockConfig();
}
export async function requireUnlocked(request:Request){return await projectUnlocked(request)?null:Response.json({error:'سجّل الدخول لعرض حسابات المشروع.'},{status:401,headers:{'Cache-Control':'no-store'}})}
export async function requireAdmin(request:Request){const denied=await requireUnlocked(request);if(denied)return denied;return await projectRole(request)==='admin'?null:Response.json({error:'هذا الحساب للاطلاع فقط. الإضافة والتعديل والحذف متاحة لمدير المشروع فقط.'},{status:403,headers:{'Cache-Control':'no-store'}})}

export async function requireEntryPermission(request:Request,action:'add'|'edit'){
 const denied=await requireUnlocked(request);if(denied)return denied;
 const {projectIdentity}=await import('./project-role');const identity=await projectIdentity(request);
 return identity&&(action==='add'?identity.canAdd:identity.canEdit)?null:Response.json({error:'لا توجد لديك صلاحية '+(action==='add'?'الإضافة':'التعديل')+'.'},{status:403});
}
