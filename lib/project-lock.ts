import {getDb} from '../db';
import {migrationControl} from '../db/schema';
import {eq} from 'drizzle-orm';
import {projectRole} from './project-role';
export {cookieName,randomToken,digest,hashPassword,sessionCookie,cookieValue,equalHash} from './auth-crypto';
export async function projectUnlocked(request:Request){
 return !!await projectRole(request);
}
export async function requireUnlocked(request:Request){if(!await projectUnlocked(request))return Response.json({error:'سجّل الدخول لعرض حسابات المشروع.'},{status:401});if(!['GET','HEAD','OPTIONS'].includes(request.method)&&new URL(request.url).pathname!=='/api/migration/freeze'){const [state]=await getDb().select().from(migrationControl).where(eq(migrationControl.id,1));if(state?.frozen)return Response.json({error:'الحسابات متاحة للقراءة أثناء النقل.'},{status:503})}return null}
export async function requireAdmin(request:Request){const denied=await requireUnlocked(request);if(denied)return denied;return await projectRole(request)==='admin'?null:Response.json({error:'هذا الحساب للاطلاع فقط. الإضافة والتعديل والحذف متاحة لمدير المشروع فقط.'},{status:403,headers:{'Cache-Control':'no-store'}})}

export async function requireEntryPermission(request:Request,action:'add'|'edit'){
 const denied=await requireUnlocked(request);if(denied)return denied;
 const {projectIdentity}=await import('./project-role');const identity=await projectIdentity(request);
 return identity&&(action==='add'?identity.canAdd:identity.canEdit)?null:Response.json({error:'لا توجد لديك صلاحية '+(action==='add'?'الإضافة':'التعديل')+'.'},{status:403});
}
