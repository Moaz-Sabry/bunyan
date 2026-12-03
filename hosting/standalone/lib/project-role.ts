import {getDb} from '../db';
import {projectSessions,projectUsers,legacyOwnerAccess,auditEvents} from '../db/schema';
import {eq,and} from 'drizzle-orm';
import {digest,sessionCookie} from './auth-crypto';
import {administratorName} from './admin-name';
import {enforceSessionDevice} from './device-access';
export type ProjectRole='admin'|'editor'|'viewer';
export type ProjectIdentity={id:string,name:string,role:ProjectRole,canAdd:boolean,canEdit:boolean};
// Standalone deployments never trust identity headers supplied by visitors.
const sessions=new WeakMap<Request,Promise<typeof projectSessions.$inferSelect|null>>();
const identities=new WeakMap<Request,Promise<ProjectIdentity|null>>();
const sessionIdentities=new WeakMap<Request,ProjectIdentity>();
async function readSession(request:Request){
 const token=sessionCookie(request);if(!/^[a-f0-9]{64}$/.test(token))return null;
 const [session]=await getDb().select().from(projectSessions).where(eq(projectSessions.tokenHash,await digest(token)));
 if(!session||session.expires<=Date.now())return null;
 const identity=await identityForSession(session);if(!identity)return null;
 const allowMissingCookie=request.method==='GET'&&new URL(request.url).pathname==='/api/project/access';
 const bound=await enforceSessionDevice(request,session,identity,allowMissingCookie);if(!bound)return null;
 sessionIdentities.set(request,identity);return bound;
}
export function projectSession(request:Request){let result=sessions.get(request);if(!result){result=readSession(request);sessions.set(request,result)}return result}
async function identityForSession(session:typeof projectSessions.$inferSelect):Promise<ProjectIdentity|null>{
 if(session?.userId){
  const [user]=await getDb().select().from(projectUsers).where(eq(projectUsers.id,session.userId));
  if(!user?.active||(await getDb().select({id:auditEvents.id}).from(auditEvents).where(and(eq(auditEvents.entryId,'user:'+user.id),eq(auditEvents.action,'user_delete'))).limit(1)).length)return null;
  return {id:user.id,name:user.name,role:user.canAdd||user.canEdit?'editor':'viewer',canAdd:user.canAdd,canEdit:user.canEdit};
 }
 if(session?.role==='viewer'){
  const [settings]=await getDb().select().from(legacyOwnerAccess).where(eq(legacyOwnerAccess.id,1));
  if(settings&&!settings.active)return null;
  const canAdd=settings?.canAdd??true,canEdit=settings?.canEdit??true;
  return {id:'legacy-owner',name:settings?.name||'المالك',role:canAdd||canEdit?'editor':'viewer',canAdd,canEdit};
 }
 if(session?.role==='admin_user')return {id:'project-admin',name:administratorName(),role:'admin',canAdd:true,canEdit:true};
 return null;
}
async function readIdentity(request:Request):Promise<ProjectIdentity|null>{if(!await projectSession(request))return null;return sessionIdentities.get(request)||null}
export function projectIdentity(request:Request){let result=identities.get(request);if(!result){result=readIdentity(request);identities.set(request,result)}return result}
export async function projectRole(request:Request):Promise<ProjectRole|null>{return (await projectIdentity(request))?.role||null}
