import {env} from '../../../lib/runtime-env';
import {getDb} from '../../../db';
import {projectUsers,legacyOwnerAccess,projectSessions,auditEvents} from '../../../db/schema';
import {requireAdmin} from '../../../lib/project-lock';
import {projectIdentity} from '../../../lib/project-role';
import {hashPassword,randomToken} from '../../../lib/auth-crypto';
import {eq} from 'drizzle-orm';
import {z} from 'zod';
import {administratorName} from '../../../lib/admin-name';
const headers={'Cache-Control':'no-store'};
const publicUser=(u:typeof projectUsers.$inferSelect)=>({id:u.id,username:u.username,name:u.name,canAdd:u.canAdd,canEdit:u.canEdit,active:u.active});
export async function GET(request:Request){
 const denied=await requireAdmin(request);if(denied)return denied;
 const db=getDb(),allUsers=await db.select().from(projectUsers),deleted=new Set((await db.select().from(auditEvents).where(eq(auditEvents.action,'user_delete'))).map(e=>e.entryId.slice(5))),users=allUsers.filter(u=>!deleted.has(u.id)),[owner]=await db.select().from(legacyOwnerAccess).where(eq(legacyOwnerAccess.id,1));
 const vars=env as unknown as Record<string,string|undefined>;
 return Response.json({items:[{id:'project-admin',username:vars.PROJECT_ADMIN_USERNAME||'admin',name:administratorName(),canAdd:true,canEdit:true,active:true,admin:true},...(vars.PROJECT_VIEWER_USERNAME&&!allUsers.some(u=>u.id==='legacy-owner')&&!deleted.has('legacy-owner')?[{id:'legacy-owner',username:vars.PROJECT_VIEWER_USERNAME,name:owner?.name||'المالك',canAdd:owner?.canAdd??true,canEdit:owner?.canEdit??true,active:owner?.active??true}]:[]),...users.map(publicUser)]},{headers});
}
export async function POST(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403});
 const denied=await requireAdmin(request);if(denied)return denied;
 const p=z.object({id:z.string().optional(),username:z.string().trim().min(2).max(60).regex(/^[\p{L}\p{N}_.-]+$/u),name:z.string().trim().min(2).max(80),password:z.string().min(8).max(128).optional(),canAdd:z.boolean(),canEdit:z.boolean(),active:z.boolean()}).safeParse(await request.json());
 if(!p.success)return Response.json({error:'اكتب الاسم واسم دخول بدون مسافات. كلمة المرور ٨ أحرف على الأقل.'},{status:400});
 const b=p.data,db=getDb(),vars=env as unknown as Record<string,string|undefined>;
 if(b.id==='project-admin')return Response.json({error:'حساب الإدارة الرئيسي محفوظ ولا يمكن إيقافه من هنا.'},{status:400});
 const username=b.username.toLowerCase();
 if(username===(vars.PROJECT_ADMIN_USERNAME||'').toLowerCase()||(username===(vars.PROJECT_VIEWER_USERNAME||'').toLowerCase()&&b.id!=='legacy-owner'))return Response.json({error:'اسم المستخدم مستخدم بالفعل.'},{status:409});
 try{
 const now=new Date().toISOString(),id=b.id||crypto.randomUUID();
 const [old]=await db.select().from(projectUsers).where(eq(projectUsers.id,id));
 if((await db.select().from(auditEvents).where(eq(auditEvents.entryId,'user:'+id))).some(e=>e.action==='user_delete'))return Response.json({error:'الحساب محذوف ولا يمكن إعادة تفعيله.'},{status:409});
 if(b.id&&!old&&id!=='legacy-owner')return Response.json({error:'المستخدم غير موجود.'},{status:404});
 if(!old&&!b.password&&id!=='legacy-owner')return Response.json({error:'اكتب كلمة مرور للمستخدم الجديد.'},{status:400});
 const value={username,name:b.name,canAdd:b.canAdd,canEdit:b.canEdit,active:b.active,updatedAt:now};
 if(id==='legacy-owner'&&!old&&!b.password){
  if(username!==(vars.PROJECT_VIEWER_USERNAME||'').toLowerCase())return Response.json({error:'لتغيير اسم دخول المالك اكتب كلمة مرور جديدة.'},{status:400});
  await db.insert(legacyOwnerAccess).values({id:1,name:b.name,canAdd:b.canAdd,canEdit:b.canEdit,active:b.active}).onConflictDoUpdate({target:legacyOwnerAccess.id,set:{name:b.name,canAdd:b.canAdd,canEdit:b.canEdit,active:b.active}});
 }else{
  const salt=b.password?randomToken():old!.salt,passwordHash=b.password?await hashPassword(b.password,salt):old!.passwordHash;
  await db.insert(projectUsers).values({id,...value,salt,passwordHash,createdAt:old?.createdAt||now}).onConflictDoUpdate({target:projectUsers.id,set:{...value,salt,passwordHash,failures:0,lockedUntil:0}});
 }
 if(b.password||!b.active){
  await db.delete(projectSessions).where(eq(projectSessions.userId,id));
  if(id==='legacy-owner')await db.delete(projectSessions).where(eq(projectSessions.role,'viewer'));
 }
 await db.insert(auditEvents).values({id:crypto.randomUUID(),entryId:'user:'+id,action:old||b.id?'user_update':'user_create',occurredAt:now,actorName:(await projectIdentity(request))!.name,reason:!b.active?'إيقاف المستخدم':'إدارة المستخدمين',beforeJson:old?JSON.stringify(publicUser(old)):null,afterJson:JSON.stringify({id,...value})});
 return Response.json({ok:true},{headers});
 }catch{return Response.json({error:'تعذر حفظ المستخدم. تأكد أن اسم الدخول غير مستخدم.'},{status:409,headers})}
}

// Retain identity and financial attribution; deletion revokes access atomically.
export async function DELETE(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403});
 const denied=await requireAdmin(request);if(denied)return denied;
 try{
 const parsed=z.object({id:z.string().min(1).max(100),confirm:z.literal(true)}).safeParse(await request.json());
 if(!parsed.success)return Response.json({error:'أكد حذف الحساب أولًا.'},{status:400,headers});
 const {id}=parsed.data;
 if(id==='project-admin')return Response.json({error:'لا يمكن حذف حساب الإدارة الرئيسي.'},{status:403,headers});
 const db=getDb(),actor=(await projectIdentity(request))!;
 const [old]=await db.select().from(projectUsers).where(eq(projectUsers.id,id));
 const [legacy]=await db.select().from(legacyOwnerAccess).where(eq(legacyOwnerAccess.id,1));
 const vars=env as unknown as Record<string,string|undefined>;
 if((!old&&(id!=='legacy-owner'||!vars.PROJECT_VIEWER_USERNAME))||(await db.select().from(auditEvents).where(eq(auditEvents.entryId,'user:'+id))).some(e=>e.action==='user_delete'))return Response.json({error:'المستخدم غير موجود.'},{status:404,headers});
 const now=new Date().toISOString(),name=old?.name||legacy?.name||'المالك';
 const tombstone={id,username:(vars.PROJECT_VIEWER_USERNAME||id).toLowerCase(),name,salt:randomToken(),passwordHash:randomToken(),canAdd:false,canEdit:false,active:false,createdAt:now,updatedAt:now};
 await db.batch([
 old?db.update(projectUsers).set({active:false,canAdd:false,canEdit:false,salt:randomToken(),passwordHash:randomToken(),updatedAt:now}).where(eq(projectUsers.id,id)):db.insert(projectUsers).values(tombstone),
 db.delete(projectSessions).where(eq(projectSessions.userId,id)),
 ...(id==='legacy-owner'?[db.delete(projectSessions).where(eq(projectSessions.role,'viewer'))]:[]),
 db.insert(auditEvents).values({id:crypto.randomUUID(),entryId:'user:'+id,action:'user_delete',occurredAt:now,actorName:actor.name,reason:'حذف حساب المستخدم مع الاحتفاظ بالسجلات المالية',beforeJson:JSON.stringify(old?publicUser(old):{id,name}),afterJson:JSON.stringify({id,active:false,deleted:true})})
 ]);
 return Response.json({ok:true},{headers});
 }catch{return Response.json({error:'تعذر حذف الحساب. حاول مرة أخرى.'},{status:500,headers})}
}
