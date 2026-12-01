import {safeTrackAccountDevice,attachDeviceCookie} from '../../../../lib/account-devices';
import {getDb} from '../../../../db';
import {pushSubscriptions,pushDeliveries,projectNotifications} from '../../../../db/schema';
import {projectIdentity} from '../../../../lib/project-role';
import {digest,sessionCookie} from '../../../../lib/auth-crypto';
import {pushConfigured,validPushEndpoint,sendProjectNotifications} from '../../../../lib/project-notifications';
import {eq,and,ne} from 'drizzle-orm';
import {z} from 'zod';
const headers={'Cache-Control':'no-store'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});
const endpoint=z.string().max(3000).refine(validPushEndpoint);
const key=z.string().regex(/^[A-Za-z0-9_-]+={0,2}$/).max(200);
export async function POST(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return json({error:'الطلب غير مسموح.'},403);
 try{
 const identity=await projectIdentity(request);if(!identity)return json({error:'سجّل الدخول أولًا.'},401);
 if(!pushConfigured())return json({error:'إرسال الإشعارات غير جاهز الآن.'},503);
 const parsed=z.object({subscription:z.object({endpoint,keys:z.object({p256dh:key,auth:key}).strict(),expirationTime:z.number().nullable().optional()}).strict()}).strict().safeParse(await request.json());
 if(!parsed.success)return json({error:'الجهاز لم يرسل اشتراك إشعارات صحيحًا.'},400);
 const b=parsed.data.subscription;
 if(Buffer.from(b.keys.p256dh,'base64url').length!==65||Buffer.from(b.keys.auth,'base64url').length!==16)return json({error:'مفتاح إشعارات الجهاز غير صحيح.'},400);
 const db=getDb(),id=await digest(b.endpoint),[old]=await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.id,id)),existing=await db.select({id:pushSubscriptions.id}).from(pushSubscriptions).where(eq(pushSubscriptions.userId,identity.id));
 if(!old&&existing.length>=10)return json({error:'وصلت للحد الأقصى من أجهزة التنبيهات.'},400);
 const sessionHash=await digest(sessionCookie(request)),device=await safeTrackAccountDevice(request,identity,{permission:'granted'});
 await db.insert(pushSubscriptions).values({id,userId:identity.id,sessionHash,endpoint:b.endpoint,p256dh:b.keys.p256dh,auth:b.keys.auth,createdAt:new Date().toISOString(),deviceId:device?.id||null}).onConflictDoUpdate({target:pushSubscriptions.id,set:{userId:identity.id,sessionHash,p256dh:b.keys.p256dh,auth:b.keys.auth,deviceId:device?.id||null}});
 const fresh=!old||old.userId!==identity.id;
 if(fresh){
  await db.delete(pushDeliveries).where(eq(pushDeliveries.subscriptionId,id));
  // A new device receives future transactions, not a flood of old entries.
  const entries=await db.select().from(projectNotifications).where(ne(projectNotifications.id,'cash-low'));
  if(entries.length)await db.insert(pushDeliveries).values(await Promise.all(entries.map(async item=>({id:await digest(id+'\n'+item.id),notificationId:item.id,subscriptionId:id,version:item.version,deliveredVersion:item.version,claimedUntil:0})))).onConflictDoNothing();
  await sendProjectNotifications('cash-low',id);
 }
 return attachDeviceCookie(json({ok:true,id}),device);
 }catch{return json({error:'تعذر حفظ تفعيل الإشعارات. حاول مرة أخرى.'},503)}
}
export async function DELETE(request:Request){if(request.headers.get('origin')!==new URL(request.url).origin)return json({error:'الطلب غير مسموح.'},403);try{const identity=await projectIdentity(request);if(!identity)return json({error:'سجّل الدخول أولًا.'},401);const parsed=z.object({endpoint}).strict().safeParse(await request.json());if(!parsed.success)return json({error:'راجع اشتراك الجهاز.'},400);const db=getDb(),id=await digest(parsed.data.endpoint);const [removed]=await db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.id,id),eq(pushSubscriptions.userId,identity.id))).returning({id:pushSubscriptions.id});if(removed)await db.delete(pushDeliveries).where(eq(pushDeliveries.subscriptionId,id));return json({ok:true})}catch{return json({error:'تعذر إيقاف الإشعارات.'},503)}}
