import {deviceNetwork} from './device-network';
import {getDb} from '../db';
import {accountDevices,passkeys,pushSubscriptions,projectUsers,legacyOwnerAccess,projectSessions,auditEvents} from '../db/schema';
import {and,desc,eq,gt,inArray} from 'drizzle-orm';
import {digest} from './auth-crypto';
import {accessMetadata} from './access-metadata';
import {passkeyAccount} from './passkey-account';
import {env} from './runtime-env';
import {administratorName} from './admin-name';
import {browserDeviceContext} from './browser-device-cookie';

export type DevicePermission='granted'|'denied'|'default'|'unsupported'|'unknown';
export type DeviceLoginMethod='password'|'passkey';
type Actor={id:string,name:string};
type TrackOptions={permission?:DevicePermission,loginMethod?:DeviceLoginMethod,passkeyId?:string};
export type TrackedDevice={id:string,cookie?:string};
const timestamp=()=>new Date().toISOString();

/** A browser cookie identifies a browser profile, never a unique physical device. */
export async function trackAccountDevice(request:Request,actor:Actor,options:TrackOptions={}):Promise<TrackedDevice>{
 const context=browserDeviceContext(request)!,id=await digest(actor.id+'\n'+context.token);
 const db=getDb(),now=timestamp(),metadata=accessMetadata(request),[old]=await db.select().from(accountDevices).where(eq(accountDevices.id,id));
 const model=metadata.model==='غير متاح'&&old?.model?old.model:metadata.model;
 const fresh=deviceNetwork(request),hasNetwork=Object.values(fresh).some(Boolean),network=hasNetwork?{city:fresh.city||(fresh.ip&&fresh.ip===old?.ip?old?.city:null)||null,country:fresh.country||(fresh.ip&&fresh.ip===old?.ip?old?.country:null)||null,ip:fresh.ip}:{city:old?.city||null,country:old?.country||null,ip:old?.ip||null};
 const changed=old?.city!==network.city||old?.country!==network.country||old?.ip!==network.ip||!old||options.loginMethod||options.passkeyId||options.permission!==undefined&&(options.permission!==old.permission||!old.permissionCheckedAt||Date.now()-Date.parse(old.permissionCheckedAt)>=60000)||old.device!==metadata.device||old.browser!==metadata.browser||old.os!==metadata.os||old.model!==model;
 if(changed||Date.now()-Date.parse(old.lastSeenAt)>=60000){
  const updates={name:actor.name,device:metadata.device,browser:metadata.browser,os:metadata.os,model,...network,lastSeenAt:now,
   ...(options.permission!==undefined?{permission:options.permission,permissionCheckedAt:now}:{}),
   ...(options.loginMethod?{lastLoginAt:now,lastLoginMethod:options.loginMethod}:{}),
   ...(options.passkeyId?{lastPasskeyId:options.passkeyId}:{}),
  };
  await db.insert(accountDevices).values({id,userId:actor.id,firstSeenAt:now,...updates}).onConflictDoUpdate({target:accountDevices.id,set:updates});
 }
 return {id,cookie:context.cookie};
}
/** Monitoring must not invalidate a successful sign-in or passkey enrollment. */
export async function safeTrackAccountDevice(request:Request,actor:Actor,options:TrackOptions={}):Promise<TrackedDevice|null>{
 try{return await trackAccountDevice(request,actor,options)}catch{console.warn('Bunyan account device status could not be recorded');return null}
}
export function attachDeviceCookie(response:Response,device:TrackedDevice|null){if(device?.cookie)response.headers.append('Set-Cookie',device.cookie);return response}

export async function accountDeviceOverview(){
 const db=getDb(),now=Date.now(),generatedAt=timestamp();
 const [deviceRows,userRows,ownerRows,deletedRows,credentialRows,subscriptions]=await Promise.all([
  db.select().from(accountDevices).orderBy(desc(accountDevices.lastSeenAt)).limit(1001),
  db.select({id:projectUsers.id,name:projectUsers.name,username:projectUsers.username,active:projectUsers.active}).from(projectUsers).limit(501),
  db.select().from(legacyOwnerAccess).where(eq(legacyOwnerAccess.id,1)),
  db.select({entryId:auditEvents.entryId}).from(auditEvents).where(eq(auditEvents.action,'user_delete')),
  db.select({id:passkeys.id,userId:passkeys.userId,credentialVersion:passkeys.credentialVersion,deviceId:passkeys.deviceId,createdAt:passkeys.createdAt}).from(passkeys).limit(5001),
  db.select({id:pushSubscriptions.id,userId:pushSubscriptions.userId,sessionHash:pushSubscriptions.sessionHash,deviceId:pushSubscriptions.deviceId}).from(pushSubscriptions).limit(5001),
 ]);
 const truncated=deviceRows.length>1000||userRows.length>500||credentialRows.length>5000||subscriptions.length>5000;
 const devices=deviceRows.slice(0,1000),users=userRows.slice(0,500),deleted=new Set(deletedRows.map(r=>r.entryId.slice(5))),vars=env as unknown as Record<string,string|undefined>;
 const accounts=new Map<string,{id:string,name:string,username?:string,active:boolean}>();
 accounts.set('project-admin',{id:'project-admin',name:administratorName(),username:vars.PROJECT_ADMIN_USERNAME||'admin',active:true});
 if(vars.PROJECT_VIEWER_USERNAME&&!users.some(u=>u.id==='legacy-owner')&&!deleted.has('legacy-owner'))accounts.set('legacy-owner',{id:'legacy-owner',name:ownerRows[0]?.name||'المالك',username:vars.PROJECT_VIEWER_USERNAME,active:ownerRows[0]?.active??true});
 for(const user of users)if(!deleted.has(user.id))accounts.set(user.id,user);
 // Existing feature records remain visible even before their browser reconnects.
 for(const row of [...devices,...credentialRows,...subscriptions])if(!accounts.has(row.userId)&&!deleted.has(row.userId))accounts.set(row.userId,{id:row.userId,name:'name' in row?String(row.name):'حساب سابق',active:false});
 const accountCache=new Map<string,Awaited<ReturnType<typeof passkeyAccount>>>();
 const featureAccounts=new Set([...credentialRows,...subscriptions].map(row=>row.userId));
 const ids=[...accounts.keys()].filter(id=>featureAccounts.has(id));
 // Bound concurrent credential checks; no credential/hash data leaves this helper.
 for(let offset=0;offset<ids.length;offset+=10)await Promise.all(ids.slice(offset,offset+10).map(async id=>{accountCache.set(id,await passkeyAccount(id))}));
 const hashes=[...new Set(subscriptions.map(s=>s.sessionHash))];
 const sessions:Array<typeof projectSessions.$inferSelect>=[];
 for(let offset=0;offset<hashes.length;offset+=50)sessions.push(...await db.select().from(projectSessions).where(and(inArray(projectSessions.tokenHash,hashes.slice(offset,offset+50)),gt(projectSessions.expires,now))));
 const sessionMap=new Map(sessions.map(s=>[s.tokenHash,s]));
 const activeSubscriptions=subscriptions.filter(subscription=>{
  if(!accountCache.get(subscription.userId))return false;
  const session=sessionMap.get(subscription.sessionHash);
  if(!session)return false;
  if(!session.deviceRequired||!session.deviceId)return false;
  const device=devices.find(d=>d.id===session.deviceId&&d.userId===subscription.userId);if(!device||device.approvalStatus!=='approved'||subscription.deviceId!==session.deviceId)return false;
  const subject=session.userId||(session.role==='admin_user'?'project-admin':session.role==='viewer'?'legacy-owner':'');
  return subject===subscription.userId;
 });
 const result=[...accounts.values()].map(account=>{
  const resolved=accountCache.get(account.id),active=account.active&&(!featureAccounts.has(account.id)||!!resolved);
  const keys=credentialRows.filter(key=>key.userId===account.id&&!!resolved&&key.credentialVersion===resolved.version);
  const pushes=activeSubscriptions.filter(s=>s.userId===account.id);
  const unlinkedPasskeys=keys.filter(k=>!k.deviceId).length,unlinkedPushSubscriptions=pushes.filter(s=>!s.deviceId).length;
  return {...account,active,passkeyCount:keys.length,unlinkedPasskeys,unlinkedPushSubscriptions,devices:devices.filter(d=>d.userId===account.id).map(device=>{
   const registered=keys.some(k=>k.deviceId===device.id||k.id===device.lastPasskeyId);
   const subscribed=pushes.some(s=>s.deviceId===device.id);
   const permission=device.permission as DevicePermission;
   const passkeyStatus: 'enabled'|'not_registered'|'unknown'=registered?'enabled':unlinkedPasskeys?'unknown':'not_registered';
   const pushStatus:'enabled'|'disabled'|'permission_denied'|'unknown'=!active?'disabled':permission==='denied'?'permission_denied':subscribed&&!['default','unsupported'].includes(permission)?'enabled':!subscribed&&unlinkedPushSubscriptions&&permission==='unknown'?'unknown':'disabled';
   return {id:device.id,approvalStatus:device.approvalStatus as 'pending'|'approved'|'rejected',approvalVersion:device.approvalVersion,requestedAt:device.requestedAt,decidedAt:device.decidedAt,device:device.device,browser:device.browser,os:device.os,model:device.model,city:device.city,country:device.country,ip:device.ip,firstSeenAt:device.firstSeenAt,lastSeenAt:device.lastSeenAt,lastLoginAt:device.lastLoginAt,lastLoginMethod:device.lastLoginMethod as DeviceLoginMethod|null,passkeyStatus,pushStatus,permission,permissionCheckedAt:device.permissionCheckedAt};
  })};
 });
 return {accounts:result,generatedAt,truncated};
}
