import {env} from 'cloudflare:workers';
import {getDb} from '../db';
import {projectSessions,projectUsers,legacyOwnerAccess,auditEvents} from '../db/schema';
import {eq} from 'drizzle-orm';
import {digest,sessionCookie} from './auth-crypto';
export type ProjectRole='admin'|'editor'|'viewer';
export type ProjectIdentity={id:string,name:string,role:ProjectRole,canAdd:boolean,canEdit:boolean};
export function administratorIdentity(request:Request){
 const email=request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase(),id=request.headers.get('oai-authenticated-user-id');
 const admin=(env as unknown as Record<string,unknown>).PROJECT_ADMIN_EMAIL;
 return !!email&&!!id&&typeof admin==='string'&&email===admin.trim().toLowerCase();
}
export async function projectSession(request:Request){
 const token=sessionCookie(request);if(!/^[a-f0-9]{64}$/.test(token))return null;
 const [session]=await getDb().select().from(projectSessions).where(eq(projectSessions.tokenHash,await digest(token)));
 return session&&session.expires>Date.now()?session:null;
}
export async function projectIdentity(request:Request):Promise<ProjectIdentity|null>{
 const session=await projectSession(request);
 if(session?.userId){
  const [user]=await getDb().select().from(projectUsers).where(eq(projectUsers.id,session.userId));
  if(!user?.active||(await getDb().select().from(auditEvents).where(eq(auditEvents.entryId,'user:'+user.id))).some(e=>e.action==='user_delete'))return null;
  return {id:user.id,name:user.name,role:user.canAdd||user.canEdit?'editor':'viewer',canAdd:user.canAdd,canEdit:user.canEdit};
 }
 if(session?.role==='viewer'){
  const [settings]=await getDb().select().from(legacyOwnerAccess).where(eq(legacyOwnerAccess.id,1));
  if(settings&&!settings.active)return null;
  const canAdd=settings?.canAdd??true,canEdit=settings?.canEdit??true;
  return {id:'legacy-owner',name:settings?.name||'المالك',role:canAdd||canEdit?'editor':'viewer',canAdd,canEdit};
 }
 if(session?.role==='admin_user'||administratorIdentity(request))return {id:'project-admin',name:'معاذ',role:'admin',canAdd:true,canEdit:true};
 return null;
}
export async function projectRole(request:Request):Promise<ProjectRole|null>{return (await projectIdentity(request))?.role||null}
