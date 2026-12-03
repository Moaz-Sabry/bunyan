import {projectIdentity,projectSession} from '../../../lib/project-role';
import {accountDeviceOverview} from '../../../lib/account-devices';
import {deviceAccessRequestView} from '../../../lib/device-request-notifications';
import {getDb} from '../../../db';
import {accountDevices,auditEvents,projectSessions,pushSubscriptions} from '../../../db/schema';
import {eq,and,isNotNull} from 'drizzle-orm';
import {passkeyAccount} from '../../../lib/passkey-account';
import {z} from 'zod';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});
export async function GET(request:Request){
 try{
  const identity=await projectIdentity(request);
  if(!identity)return json({error:'سجّل الدخول أولًا.'},401);
  if(identity.role!=='admin')return json({error:'أجهزة الحساب متاحة للإدارة فقط.'},403);
  const id=new URL(request.url).searchParams.get('id');
  if(id!==null){if(!/^[a-f0-9]{64}$/.test(id))return json({error:'راجع طلب الجهاز.'},400);const item=await deviceAccessRequestView(id);return json({items:item?[item]:[]})}
  const snapshot=await accountDeviceOverview(),session=await projectSession(request);return json({...snapshot,accounts:snapshot.accounts.map(account=>({...account,devices:account.devices.map(device=>({...device,isCurrent:device.id===session?.deviceId}))}))});
 }catch{return json({error:'تعذر تحميل أجهزة الحساب. حاول مرة أخرى.'},503)}
}
export async function PATCH(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return json({error:'الطلب غير مسموح.'},403);
 try{
  const identity=await projectIdentity(request);if(!identity)return json({error:'سجّل الدخول أولًا.'},401);
  if(identity.role!=='admin')return json({error:'الموافقة على الأجهزة متاحة للإدارة فقط.'},403);
  let body:unknown;try{body=await request.json()}catch{return json({error:'راجع قرار الجهاز.'},400)}
  const parsed=z.object({id:z.string().regex(/^[a-f0-9]{64}$/),version:z.number().int().nonnegative(),action:z.enum(['approve','reject','revoke'])}).strict().safeParse(body);
  if(!parsed.success)return json({error:'راجع قرار الجهاز.'},400);
  const {id,version,action}=parsed.data,db=getDb(),[before]=await db.select().from(accountDevices).where(eq(accountDevices.id,id));
  const revoke=action==='revoke';
  if(!before||before.approvalVersion!==version||(revoke?before.approvalStatus==='rejected':before.approvalStatus!=='pending'||before.requestedAt===null))return json({error:'طلب الجهاز اتغير. حدّث الصفحة.'},409);
  if(revoke&&(await projectSession(request))?.deviceId===id)return json({error:'لا يمكن حذف جهاز الإدارة الذي تستخدمه الآن.'},409);
  if(!revoke&&!await passkeyAccount(before.userId))return json({error:'الحساب غير متاح للموافقة على جهاز جديد.'},409);
  const at=new Date().toISOString(),status=action==='approve'?'approved':'rejected';
  // Approved devices cannot be rejected here, including the current manager's.
  // The CAS makes concurrent approve/reject decisions mutually exclusive.
  const [updated]=await db.update(accountDevices).set({approvalStatus:status,approvalVersion:version+1,decidedAt:at,decidedBy:identity.id}).where(and(eq(accountDevices.id,id),eq(accountDevices.approvalStatus,before.approvalStatus),eq(accountDevices.approvalVersion,version),...(revoke?[]:[isNotNull(accountDevices.requestedAt)]))).returning();
  if(!updated)return json({error:'طلب الجهاز اتغير. حدّث الصفحة.'},409);
  if(revoke)await db.batch([db.delete(projectSessions).where(eq(projectSessions.deviceId,id)),db.delete(pushSubscriptions).where(eq(pushSubscriptions.deviceId,id))]);
  try{await db.insert(auditEvents).values({id:crypto.randomUUID(),entryId:'device:'+id,action:action==='approve'?'device_approve':revoke?'device_revoke':'device_reject',actorId:identity.id,actorName:identity.name,occurredAt:at,reason:action==='approve'?'اعتماد طلب دخول الجهاز':revoke?'حذف الجهاز وسحب اعتماده':'رفض طلب دخول الجهاز',beforeJson:JSON.stringify({userId:before.userId,status:before.approvalStatus,version:before.approvalVersion}),afterJson:JSON.stringify({userId:before.userId,status,version:updated.approvalVersion})})}catch{console.warn('Bunyan device approval audit could not be recorded')}
  return json({ok:true,id,approvalStatus:updated.approvalStatus,approvalVersion:updated.approvalVersion});
 }catch{return json({error:'تعذر حفظ قرار الجهاز. حاول مرة أخرى.'},503)}
}
