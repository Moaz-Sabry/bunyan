import webpush from 'web-push';
import {getDb} from '../db';
import {projectNotifications,pushSubscriptions,pushDeliveries,entries,notificationStates,accountDevices} from '../db/schema';
import {eq,and,sql,desc,inArray,getTableColumns,or} from 'drizzle-orm';
import {digest} from './auth-crypto';
import {formatMoney,isCashExpense,isSettlement} from './accounts';
const appOrigin='https://bunyan-pi-gilt.vercel.app';
export function pushConfigured(){return !!process.env.VAPID_PUBLIC_KEY&&!!process.env.VAPID_PRIVATE_KEY}
export function validPushEndpoint(value:string){try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&(url.hostname==='fcm.googleapis.com'||url.hostname==='web.push.apple.com'||url.hostname==='updates.push.services.mozilla.com'||url.hostname.endsWith('.push.services.mozilla.com')||url.hostname.endsWith('.notify.windows.com')||url.hostname.endsWith('.push.microsoft.com'))}catch{return false}}
export function briefNotificationDescription(description:string){const text=description.replace(/\s+/gu,' ').trim();const letters=Array.from(text);return letters.length>36?letters.slice(0,35).join('').trimEnd()+'…':text}
export function notificationView(item:typeof projectNotifications.$inferSelect & {method?:string|null}){
 const title=item.type==='low_balance'?'تنبيه انخفاض رصيد الخزنة':item.type==='income'?'دفعة واردة':isSettlement(item)?'تسوية':'مصروف';
 const remaining=item.balanceAfter!==null&&Number.isSafeInteger(item.balanceAfter)?item.balanceAfter:null;
 const statement=briefNotificationDescription(item.description);
 const action=item.type==='income'?`تم إضافة مبلغ ${formatMoney(item.amount)} جنيه.`:isSettlement(item)?`تمت تسوية مبلغ ${formatMoney(item.amount)} جنيه.`:`${item.method&&isCashExpense({type:item.type,method:item.method})?'تم خصم مبلغ':'تم تسجيل مصروف بقيمة'} ${formatMoney(item.amount)} جنيه.`;
 const body=item.type==='low_balance'?`رصيد الخزنة ${formatMoney(item.amount)} ج.م، أقل من ٥٠٠٠ جنيه.`:[action,statement?`البيان: ${statement}`:'',remaining!==null?`الرصيد الحالي: ${formatMoney(remaining)} جنيه.`:'','شكرًا لاستخدامكم بُنيان.'].filter(Boolean).join('\n');
 return {id:item.id,entryId:item.entryId,type:item.type,title,body,amount:item.amount,balanceAfter:remaining,date:item.date,description:item.description,party:item.party,version:item.version,deleted:item.deleted,updatedAt:item.updatedAt};
}
export async function activePushSubscription(subscription:typeof pushSubscriptions.$inferSelect){
 // Re-use normal identity validation; revoked/expired sessions and disabled accounts
 // cannot continue receiving private financial notifications on an old device.
 const db=getDb();const {projectSessions}=await import('../db/schema');
 const [session]=await db.select().from(projectSessions).where(eq(projectSessions.tokenHash,subscription.sessionHash));
 if(!session||session.expires<=Date.now())return null;
 // projectIdentity hashes a raw cookie, so inspect session-linked identity with the
 // same account state rules through the shared account resolver instead.
 const {passkeyAccount}=await import('./passkey-account');
 const subject=session.userId|| (session.role==='admin_user'?'project-admin':session.role==='viewer'?'legacy-owner':'');
 if(subject!==subscription.userId)return null;
 if(!session.deviceRequired||!session.deviceId||subscription.deviceId!==session.deviceId)return null;
 const [device]=await db.select({id:accountDevices.id}).from(accountDevices).where(and(eq(accountDevices.id,session.deviceId),eq(accountDevices.userId,subject),eq(accountDevices.approvalStatus,'approved')));
 if(!device)return null;
 const account=subject?await passkeyAccount(subject):null;
 return account?{id:account.id,role:account.role}:null;
}
async function deliver(item:typeof projectNotifications.$inferSelect,subscription:typeof pushSubscriptions.$inferSelect,role:string,attempt=0){
 const db=getDb(),id=await digest(subscription.id+'\n'+item.id),now=Date.now();
 const [claimed]=await db.insert(pushDeliveries).values({id,notificationId:item.id,subscriptionId:subscription.id,version:item.version,deliveredVersion:0,claimedUntil:now+20000}).onConflictDoUpdate({target:pushDeliveries.id,set:{version:item.version,claimedUntil:now+20000},setWhere:sql`(${pushDeliveries.version}<${item.version} OR (${pushDeliveries.version}=${item.version} AND ${pushDeliveries.deliveredVersion}<${item.version} AND ${pushDeliveries.claimedUntil}<${now}))`}).returning({id:pushDeliveries.id});
 if(!claimed)return;
 try{
  // Re-read immediately before sending so a queued prior revision cannot replace
  // the latest entry details. The stable tag also replaces visible OS cards.
  const [current]=await db.select({...getTableColumns(projectNotifications),method:entries.method}).from(projectNotifications).leftJoin(entries,eq(projectNotifications.entryId,entries.id)).where(eq(projectNotifications.id,item.id));
  if(!current||current.version!==item.version){await db.update(pushDeliveries).set({claimedUntil:0}).where(and(eq(pushDeliveries.id,id),eq(pushDeliveries.version,item.version)));return}
  const [state]=await db.select().from(notificationStates).where(and(eq(notificationStates.userId,subscription.userId),eq(notificationStates.notificationId,current.id)));
  const consumed=current.type==='low_balance'?Math.max(state?.readVersion||0,state?.dismissedVersion||0)>=current.version:Math.max(state?.readVersion||0,state?.dismissedVersion||0)>0;
  if(consumed&&!current.deleted){await db.update(pushDeliveries).set({deliveredVersion:item.version,claimedUntil:0}).where(and(eq(pushDeliveries.id,id),eq(pushDeliveries.version,item.version)));return}
  const view=notificationView(current),path=role==='admin_user'?'/':'/client';
  const url=path+'?notification='+encodeURIComponent(current.entryId||'cash-low');
  await webpush.sendNotification({endpoint:subscription.endpoint,keys:{p256dh:subscription.p256dh,auth:subscription.auth}},JSON.stringify({...view,tag:'bunyan-'+current.id,url,renotify:false}),{vapidDetails:{subject:appOrigin,publicKey:process.env.VAPID_PUBLIC_KEY!,privateKey:process.env.VAPID_PRIVATE_KEY!},TTL:86400,urgency:'high',topic:(await digest(current.id)).slice(0,32),timeout:5000});
  await db.update(pushDeliveries).set({deliveredVersion:item.version,claimedUntil:0}).where(and(eq(pushDeliveries.id,id),eq(pushDeliveries.version,item.version)));
 }catch(error){
  const status=Number((error as {statusCode?:number})?.statusCode);
  if(status===404||status===410){await db.batch([db.delete(pushSubscriptions).where(eq(pushSubscriptions.id,subscription.id)),db.delete(pushDeliveries).where(eq(pushDeliveries.subscriptionId,subscription.id))]);return}
  await db.update(pushDeliveries).set({claimedUntil:0}).where(and(eq(pushDeliveries.id,id),eq(pushDeliveries.version,item.version)));
  if(attempt===0&&(!status||status===429||status>=500)){await new Promise(resolve=>setTimeout(resolve,250));await deliver(item,subscription,role,1)}else console.warn('Bunyan push delivery failed',{status:status||'network'});
 }
}
export async function sendProjectNotifications(entryId?:string,onlySubscriptionId?:string){
 if(!pushConfigured())return;
 try{
  const db=getDb();const items=await db.select().from(projectNotifications).where(and(entryId==='cash-low'?eq(projectNotifications.id,'cash-low'):entryId?inArray(projectNotifications.id,['entry:'+entryId,'cash-low']):undefined,or(eq(projectNotifications.type,'low_balance'),and(eq(projectNotifications.version,1),eq(projectNotifications.deleted,false))))).orderBy(desc(projectNotifications.updatedAt)).limit(100);
  const subscriptions=await db.select().from(pushSubscriptions).where(onlySubscriptionId?eq(pushSubscriptions.id,onlySubscriptionId):undefined);
  await Promise.allSettled(subscriptions.map(async subscription=>{
   if(!validPushEndpoint(subscription.endpoint))return;
   const identity=await activePushSubscription(subscription);if(!identity)return;
   // At most two messages for one committed financial save; all device sends
   // have their own bounded transport timeout.
   await Promise.allSettled(items.map(item=>deliver(item,subscription,identity.role)));
  }));
 }catch{
  // Financial saves have already committed. Bell records stay in the database
  // even if a push provider is temporarily unavailable.
 }
}

