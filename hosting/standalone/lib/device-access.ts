import {deviceNetwork} from './device-network';
import {getDb} from '../db';
import {accountDevices,projectSessions} from '../db/schema';
import {eq,and,isNull} from 'drizzle-orm';
import {digest} from './auth-crypto';
import {accessMetadata} from './access-metadata';
import {browserDeviceContext} from './browser-device-cookie';
import {notifyDeviceAccessRequest} from './device-request-notifications';
export type DeviceAccess={approved:boolean,deviceId:string,cookie?:string,firstRequest:boolean};
type Actor={id:string,name:string};
type Session=typeof projectSessions.$inferSelect;
const subject=(session:Session)=>session.userId||(session.role==='admin_user'?'project-admin':session.role==='viewer'?'legacy-owner':'');
const now=()=>new Date().toISOString();
function deviceFields(request:Request,actor:Actor){const metadata=accessMetadata(request),at=now();return {...deviceNetwork(request),userId:actor.id,name:actor.name,device:metadata.device,browser:metadata.browser,os:metadata.os,model:metadata.model,firstSeenAt:at,lastSeenAt:at}}
/** Authorization is fail-closed. Monitoring's safeTrack helper never grants it. */
export async function enforceSessionDevice(request:Request,session:Session,actor:Actor):Promise<Session|null>{
 if(session.expires<=Date.now()||subject(session)!==actor.id||!session.deviceRequired||!session.deviceId)return null;
 const context=browserDeviceContext(request,false);if(!context)return null;
 const id=await digest(actor.id+'\n'+context.token);if(session.deviceId!==id)return null;
 const [device]=await getDb().select({id:accountDevices.id}).from(accountDevices).where(and(eq(accountDevices.id,id),eq(accountDevices.userId,actor.id),eq(accountDevices.approvalStatus,'approved')));
 return device?session:null;
}
/** Call only after a password or WebAuthn assertion has actually verified. */
export async function authorizeLoginDevice(request:Request,actor:Actor):Promise<DeviceAccess>{
 const db=getDb(),context=browserDeviceContext(request)!,id=await digest(actor.id+'\n'+context.token);
 const at=now(),[requested]=await db.insert(accountDevices).values({id,...deviceFields(request,actor),approvalStatus:'pending',approvalVersion:1,requestedAt:at}).onConflictDoUpdate({target:accountDevices.id,set:{...deviceNetwork(request),requestedAt:at,approvalVersion:1,name:actor.name,lastSeenAt:at},setWhere:and(eq(accountDevices.userId,actor.id),eq(accountDevices.approvalStatus,'pending'),isNull(accountDevices.requestedAt))}).returning({id:accountDevices.id});
 const [device]=await db.select().from(accountDevices).where(and(eq(accountDevices.id,id),eq(accountDevices.userId,actor.id)));
 if(!device)throw Error('Device authorization is unavailable');
 const approved=device.approvalStatus==='approved',firstRequest=!!requested&&!approved;
 if(firstRequest)try{await notifyDeviceAccessRequest(id)}catch{console.warn('Bunyan device request notification could not be delivered')}
 return {approved,deviceId:id,cookie:context.cookie,firstRequest};
}
export function deviceBlockedResponse(access:DeviceAccess){const response=Response.json({error:'تم تسجيل الدخول من قبل من جهاز آخر.',code:'DEVICE_NOT_APPROVED'},{status:403,headers:{'Cache-Control':'no-store'}});if(access.cookie)response.headers.append('Set-Cookie',access.cookie);return response}
