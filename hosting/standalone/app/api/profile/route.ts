import {env} from '../../../lib/runtime-env';
import {getDb} from '../../../db';
import {projectUsers,legacyOwnerAccess,auditEvents} from '../../../db/schema';
import {requireUnlocked} from '../../../lib/project-lock';
import {projectIdentity} from '../../../lib/project-role';
import {eq,and,desc} from 'drizzle-orm';
import {z} from 'zod';
const headers={'Cache-Control':'no-store'};
export async function GET(request:Request){
 try{const denied=await requireUnlocked(request);if(denied)return denied;const identity=(await projectIdentity(request))!,db=getDb();
 const [user]=identity.id==='project-admin'?[]:await db.select({username:projectUsers.username,createdAt:projectUsers.createdAt}).from(projectUsers).where(eq(projectUsers.id,identity.id));
 const [access]=await db.select({at:auditEvents.occurredAt}).from(auditEvents).where(and(eq(auditEvents.actorId,identity.id),eq(auditEvents.action,'login'))).orderBy(desc(auditEvents.occurredAt)).limit(1);
 return Response.json({name:identity.name,username:user?.username||(identity.id==='project-admin'?env.PROJECT_ADMIN_USERNAME:identity.id==='legacy-owner'?env.PROJECT_VIEWER_USERNAME:'')||'',role:identity.role,canAdd:identity.canAdd,canEdit:identity.canEdit,canRename:identity.role!=='admin',project:'أعمال برج العاصمة',createdAt:user?.createdAt||null,lastLogin:access?.at||null},{headers});
 }catch{return Response.json({error:'تعذر تحميل الملف الشخصي. حاول مرة أخرى.'},{status:500,headers})}
}
export async function PATCH(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return Response.json({error:'الطلب غير مسموح.'},{status:403,headers});
 try{const denied=await requireUnlocked(request);if(denied)return denied;const identity=(await projectIdentity(request))!;
 if(identity.role==='admin')return Response.json({error:'اسم حساب الإدارة مُدار ضمن إعدادات الحساب الرئيسية.'},{status:403,headers});
 const parsed=z.object({name:z.string().trim().min(2).max(80)}).strict().safeParse(await request.json());if(!parsed.success)return Response.json({error:'اكتب اسمًا من حرفين إلى ٨٠ حرفًا.'},{status:400,headers});
 if(parsed.data.name===identity.name)return Response.json({ok:true,name:identity.name},{headers});
 const db=getDb(),now=new Date().toISOString();const [named]=await db.select({id:projectUsers.id}).from(projectUsers).where(eq(projectUsers.id,identity.id));
 const update=named?db.update(projectUsers).set({name:parsed.data.name,updatedAt:now}).where(eq(projectUsers.id,identity.id)):identity.id==='legacy-owner'?db.insert(legacyOwnerAccess).values({id:1,name:parsed.data.name}).onConflictDoUpdate({target:legacyOwnerAccess.id,set:{name:parsed.data.name}}):null;
 if(!update)return Response.json({error:'الحساب غير موجود.'},{status:404,headers});
 await db.batch([update,db.insert(auditEvents).values({id:crypto.randomUUID(),entryId:'user:'+identity.id,action:'profile_update',actorId:identity.id,actorName:identity.name,occurredAt:now,reason:'تحديث الاسم الشخصي',beforeJson:JSON.stringify({name:identity.name}),afterJson:JSON.stringify({name:parsed.data.name})})]);
 return Response.json({ok:true,name:parsed.data.name},{headers});
 }catch{return Response.json({error:'تعذر حفظ الاسم. حاول مرة أخرى.'},{status:400,headers})}
}
