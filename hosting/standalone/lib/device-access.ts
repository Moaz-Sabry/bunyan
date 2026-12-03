import {getDb} from '../db';
import {accountDevices,projectSessions} from '../db/schema';
import {eq,and,isNull,sql,ne,exists} from 'drizzle-orm';
import {digest,sessionCookie} from './auth-crypto';
import {accessMetadata} from './access-metadata';
import {browserDeviceContext} from './browser-device-cookie';
import {notifyDeviceAccessRequest} from './device-request-notifications';
export type DeviceAccess={approved:boolean,deviceId:string,cookie?:string,firstRequest:boolean};
type Actor={id:string,name:string};
type Session=typeof projectSessions.$inferSelect;
const subject=(session:Session)=>session.userId||(session.role==='admin_user'?'project-admin':session.role==='viewer'?'legacy-owner':'');
const now=()=>new Date().toISOString();
function deviceFields(request:Request,actor:Actor){const metadata=accessMetadata(request),at=now();return {userId:actor.id,name:actor.name,device:metadata.device,browser:metadata.browser,os:metadata.os,model:metadata.model,firstSeenAt:at,lastSeenAt:at}}
/** Authorization is fail-closed. Monitoring's safeTrack helper never grants it. */
export async function enforceSessionDevice(request:Request,session:Session,actor:Actor,allowMissingCookie=false):Promise<Session|null>{
 if(session.expires<=Date.now()||subject(session)!==actor.id)return null;
 const context=browserDeviceContext(request,allowMissingCookie);if(!context)return null;
 const id=await digest(actor.id+'\n'+context.token),db=getDb();
 if(session.deviceRequired||session.deviceId){
  if(session.deviceId!==id)return null;
  const [device]=await db.select({id:accountDevices.id}).from(accountDevices).where(and(eq(accountDevices.id,id),eq(accountDevices.userId,actor.id),eq(accountDevices.approvalStatus,'approved')));return device?session:null;
 }
 // Claim the predeployment session exactly once. Competing browsers may create
 // inert monitoring rows, but only the winning session binding can approve one.
 const fields=deviceFields(request,actor),at=now();
 await db.batch([
  db.insert(accountDevices).values({id,...fields}).onConflictDoNothing({target:accountDevices.id}),
  db.update(projectSessions).set({deviceId:id,deviceRequired:true}).where(and(eq(projectSessions.tokenHash,session.tokenHash),eq(projectSessions.deviceRequired,false),isNull(projectSessions.deviceId),sql`${projectSessions.expires}>${Date.now()}`,exists(db.select({id:accountDevices.id}).from(accountDevices).where(and(eq(accountDevices.id,id),eq(accountDevices.userId,actor.id),ne(accountDevices.approvalStatus,'rejected')))))),
  db.update(accountDevices).set({approvalStatus:'approved',approvalVersion:sql`${accountDevices.approvalVersion}+1`,decidedAt:at,decidedBy:'legacy-session'}).where(and(eq(accountDevices.id,id),eq(accountDevices.userId,actor.id),eq(accountDevices.approvalStatus,'pending'),exists(db.select({hash:projectSessions.tokenHash}).from(projectSessions).where(and(eq(projectSessions.tokenHash,session.tokenHash),eq(projectSessions.deviceId,id),eq(projectSessions.deviceRequired,true))))))
 ]);
 const [bound]=await db.select().from(projectSessions).where(eq(projectSessions.tokenHash,session.tokenHash));
 if(!bound||!bound.deviceRequired||bound.deviceId!==id)return null;
 const [device]=await db.select({id:accountDevices.id}).from(accountDevices).where(and(eq(accountDevices.id,id),eq(accountDevices.userId,actor.id),eq(accountDevices.approvalStatus,'approved')));
 return device?bound:null;
}
/** Call only after a password or WebAuthn assertion has actually verified. */
export async function authorizeLoginDevice(request:Request,actor:Actor):Promise<DeviceAccess>{
 const db=getDb(),context=browserDeviceContext(request)!,id=await digest(actor.id+'\n'+context.token);
 // A user re-entering credentials in an existing, still-valid legacy session is
 // preserved, while a password alone can never bootstrap an unknown browser.
 const oldToken=sessionCookie(request);
 if(/^[a-f0-9]{64}$/.test(oldToken)){
  const [legacy]=await db.select().from(projectSessions).where(eq(projectSessions.tokenHash,await digest(oldToken)));
  if(legacy&&!legacy.deviceRequired&&!legacy.deviceId&&legacy.expires>Date.now()&&subject(legacy)===actor.id){const bound=await enforceSessionDevice(request,legacy,actor,true);if(bound)return {approved:true,deviceId:id,cookie:context.cookie,firstRequest:false}}
 }
 const at=now(),[requested]=await db.insert(accountDevices).values({id,...deviceFields(request,actor),approvalStatus:'pending',approvalVersion:1,requestedAt:at}).onConflictDoUpdate({target:accountDevices.id,set:{requestedAt:at,approvalVersion:1,name:actor.name,lastSeenAt:at},setWhere:and(eq(accountDevices.userId,actor.id),eq(accountDevices.approvalStatus,'pending'),isNull(accountDevices.requestedAt))}).returning({id:accountDevices.id});
 const [device]=await db.select().from(accountDevices).where(and(eq(accountDevices.id,id),eq(accountDevices.userId,actor.id)));
 if(!device)throw Error('Device authorization is unavailable');
 const approved=device.approvalStatus==='approved',firstRequest=!!requested&&!approved;
 if(firstRequest)try{await notifyDeviceAccessRequest(id)}catch{console.warn('Bunyan device request notification could not be delivered')}
 return {approved,deviceId:id,cookie:context.cookie,firstRequest};
}
export function deviceBlockedResponse(access:DeviceAccess){const response=Response.json({error:'تم تسجيل الدخول من قبل من جهاز آخر.',code:'DEVICE_NOT_APPROVED'},{status:403,headers:{'Cache-Control':'no-store'}});if(access.cookie)response.headers.append('Set-Cookie',access.cookie);return response}
