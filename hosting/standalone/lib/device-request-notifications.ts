import webpush from 'web-push';
import {getDb} from '../db';
import {accountDevices,projectSessions,pushSubscriptions,pushDeliveries} from '../db/schema';
import {eq,and,sql,gt,isNull,or,getTableColumns} from 'drizzle-orm';
import {digest} from './auth-crypto';
import {activePushSubscription,pushConfigured,validPushEndpoint} from './project-notifications';

const brief=(value:string)=>Array.from(value.replace(/[\u0000-\u001f\u007f]/gu,' ').replace(/\s+/gu,' ').trim()).slice(0,60).join('');
/** Security requests are never stored in the shared financial notification feed. */
export async function deviceAccessRequestView(deviceId:string){
 if(!/^[a-f0-9]{64}$/.test(deviceId))return null;
 const [device]=await getDb().select().from(accountDevices).where(eq(accountDevices.id,deviceId));
 if(!device?.requestedAt)return null;
 return {id:'device-request:'+device.id,deviceId:device.id,kind:'device-access-request',title:'طلب دخول من جهاز جديد',body:brief(device.name)+' — '+brief(device.device)+' · '+brief(device.browser),version:device.approvalVersion,deleted:device.approvalStatus!=='pending',url:'/?deviceRequest='+encodeURIComponent(device.id)};
}

export async function notifyDeviceAccessRequest(deviceId:string){
 if(!pushConfigured())return;
 const item=await deviceAccessRequestView(deviceId);if(!item||item.deleted)return;
 const db=getDb(),subscriptions=await db.select(getTableColumns(pushSubscriptions)).from(pushSubscriptions)
  .innerJoin(projectSessions,eq(projectSessions.tokenHash,pushSubscriptions.sessionHash))
  .leftJoin(accountDevices,and(eq(accountDevices.id,projectSessions.deviceId),eq(accountDevices.userId,'project-admin')))
  .where(and(eq(pushSubscriptions.userId,'project-admin'),eq(projectSessions.role,'admin_user'),isNull(projectSessions.userId),gt(projectSessions.expires,Date.now()),or(
   and(eq(projectSessions.deviceRequired,false),isNull(projectSessions.deviceId)),
   and(eq(accountDevices.approvalStatus,'approved'),eq(pushSubscriptions.deviceId,projectSessions.deviceId))
  ))).limit(100);
 // A verified pending request is durable in account_devices even if transport fails.
 for(let offset=0;offset<subscriptions.length;offset+=10)await Promise.allSettled(subscriptions.slice(offset,offset+10).map(async subscription=>{
  if(!validPushEndpoint(subscription.endpoint))return;
  const actor=await activePushSubscription(subscription);if(actor?.id!=='project-admin'||actor.role!=='admin_user')return;
  const id=await digest(subscription.id+'\n'+item.id),now=Date.now();
  const [claim]=await db.insert(pushDeliveries).values({id,notificationId:item.id,subscriptionId:subscription.id,version:item.version,deliveredVersion:0,claimedUntil:now+20000}).onConflictDoUpdate({target:pushDeliveries.id,set:{claimedUntil:now+20000},setWhere:sql`${pushDeliveries.deliveredVersion}<${item.version} AND ${pushDeliveries.claimedUntil}<${now}`}).returning({id:pushDeliveries.id});
  if(!claim)return;
  for(let attempt=0;attempt<2;attempt++){
   const latest=await deviceAccessRequestView(deviceId);if(!latest||latest.deleted||latest.version!==item.version)return;
   if(!await activePushSubscription(subscription))return;
   try{
    await webpush.sendNotification({endpoint:subscription.endpoint,keys:{p256dh:subscription.p256dh,auth:subscription.auth}},JSON.stringify(item),{vapidDetails:{subject:'https://bunyan-pi-gilt.vercel.app',publicKey:process.env.VAPID_PUBLIC_KEY!,privateKey:process.env.VAPID_PRIVATE_KEY!},TTL:86400,urgency:'high',topic:(await digest(item.id)).slice(0,32),timeout:5000});
    await db.update(pushDeliveries).set({deliveredVersion:item.version,claimedUntil:0}).where(eq(pushDeliveries.id,id));return;
   }catch(error){
    const status=Number((error as {statusCode?:number})?.statusCode);
    if(status===404||status===410){await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id,subscription.id));return;}
    if(attempt===0&&(!status||status===429||status>=500))continue;
    await db.update(pushDeliveries).set({claimedUntil:0}).where(eq(pushDeliveries.id,id));
   }
  }
 }));
}
