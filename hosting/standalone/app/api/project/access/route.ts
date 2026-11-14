import {accessMetadata} from '../../../../lib/access-metadata';
import {env} from '../../../../lib/runtime-env';
import {projectRole,projectSession,projectIdentity} from '../../../../lib/project-role';
import {getDb} from '../../../../db';
import {auditEvents,projectLock,projectSessions,viewerAttempts,namedAdminPassword,projectUsers,adminCredentialRevision} from '../../../../db/schema';
import {eq,lt,sql} from 'drizzle-orm';
import {z} from 'zod';
import {lockConfig,projectUnlocked,sessionCookie,digest,randomToken,hashPassword,equalHash,cookieValue} from '../../../../lib/project-lock';
async function recordAccess(request:Request,action:string,actorName:string,userId:string){await getDb().insert(auditEvents).values({id:crypto.randomUUID(),entryId:'access:'+userId,action,actorId:userId,metadataJson:JSON.stringify(accessMetadata(request,action==='unlock'?'حساب المالك عبر ChatGPT + كلمة مرور المشروع':action==='logout'?'خروج من الحساب':'كلمة مرور الحساب')),occurredAt:new Date().toISOString(),actorName,reason:'',beforeJson:null,afterJson:null})}
const json=(body:unknown,status=200,cookie?:string)=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...(cookie?{'Set-Cookie':cookie}:{})}});
export async function GET(request:Request){try{const role=await projectRole(request);return json({configured:role==='admin'?!!await lockConfig():true,unlocked:await projectUnlocked(request),role,identity:await projectIdentity(request),viewerAvailable:!!(env as unknown as Record<string,unknown>).PROJECT_VIEWER_PASSWORD_HASH})}catch{return json({error:'تعذر الاتصال بالمشروع. أعد المحاولة.'},500)}}
export async function POST(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403});
 try{
 const p=z.object({action:z.enum(['setup','unlock','lock','change','viewer-login','login']),password:z.string().max(128).optional(),username:z.string().max(100).optional(),newPassword:z.string().min(8).max(128).optional()}).safeParse(await request.json());
 if(!p.success)return json({error:'راجع البيانات. كلمة المرور الجديدة لا تقل عن ٨ أحرف.'},400);
 const b=p.data,db=getDb();
 if(b.action==='lock'){const actor=await projectIdentity(request);if(actor)await recordAccess(request,'logout',actor.name,actor.id);const token=sessionCookie(request);if(token)await db.delete(projectSessions).where(eq(projectSessions.tokenHash,await digest(token)));return json({ok:true},200,cookieValue('',request,true))}
 if(b.action==='viewer-login'||b.action==='login'){
 const vars=env as unknown as Record<string,string|undefined>;
 const username=(b.username||'').trim().toLowerCase();
 const [user]=await db.select().from(projectUsers).where(eq(projectUsers.username,username));
 if(user){
  if(!user.active||(await db.select().from(auditEvents).where(eq(auditEvents.entryId,'user:'+user.id))).some(e=>e.action==='user_delete'))return json({error:'اسم المستخدم أو كلمة المرور غير صحيحة.'},401);
  if(user.lockedUntil>Date.now())return json({error:'محاولات كثيرة. انتظر دقيقة وحاول مرة أخرى.'},429);
  if(!equalHash(await hashPassword(b.password||'',user.salt),user.passwordHash)){
   await db.update(projectUsers).set({failures:sql`${projectUsers.failures}+1`,lockedUntil:user.failures>=4?Date.now()+60000:0}).where(eq(projectUsers.id,user.id));
   return json({error:'اسم المستخدم أو كلمة المرور غير صحيحة.'},401);
  }
  await db.update(projectUsers).set({failures:0,lockedUntil:0}).where(eq(projectUsers.id,user.id));
  const token=randomToken();await db.insert(projectSessions).values({tokenHash:await digest(token),expires:Date.now()+43200000,role:'user',userId:user.id});
  await recordAccess(request,'login',user.name,user.id);
  return json({ok:true,role:user.canAdd||user.canEdit?'editor':'viewer'},200,cookieValue(token,request));
 }
 const adminLogin=b.action==='login'&&(b.username||'').trim()===vars.PROJECT_ADMIN_USERNAME;
 const [managedOwner]=!adminLogin?await db.select().from(projectUsers).where(eq(projectUsers.id,'legacy-owner')):[];
 if(managedOwner)return json({error:'اسم المستخدم أو كلمة المرور غير صحيحة.'},401);
 const attemptId=adminLogin?2:1;
 const [savedAdmin]=adminLogin?await db.select().from(namedAdminPassword).where(eq(namedAdminPassword.id,1)):[];
 const [recovery]=adminLogin&&vars.PROJECT_ADMIN_CREDENTIAL_REVISION?await db.select().from(adminCredentialRevision).where(eq(adminCredentialRevision.id,1)):[];
 const pendingReset=adminLogin&&!!vars.PROJECT_ADMIN_CREDENTIAL_REVISION&&recovery?.revision!==vars.PROJECT_ADMIN_CREDENTIAL_REVISION;
 const salt=adminLogin?(pendingReset?vars.PROJECT_ADMIN_LOGIN_SALT:(savedAdmin?.salt||vars.PROJECT_ADMIN_LOGIN_SALT)):vars.PROJECT_VIEWER_PASSWORD_SALT;
 const expectedHash=adminLogin?(pendingReset?vars.PROJECT_ADMIN_LOGIN_HASH:(savedAdmin?.passwordHash||vars.PROJECT_ADMIN_LOGIN_HASH)):vars.PROJECT_VIEWER_PASSWORD_HASH;
 const expectedUser=adminLogin?vars.PROJECT_ADMIN_USERNAME:vars.PROJECT_VIEWER_USERNAME;
 if(!salt||!expectedHash||!expectedUser)return json({error:'تعذر تسجيل الدخول بهذا الحساب.'},503);
 await db.insert(viewerAttempts).values({id:attemptId}).onConflictDoNothing();
 const [attempt]=await db.select().from(viewerAttempts).where(eq(viewerAttempts.id,attemptId));
 if(attempt.lockedUntil>Date.now())return json({error:'محاولات كثيرة. انتظر دقيقة وحاول مرة أخرى.'},429);
 const candidate=await hashPassword(b.password||'',salt);
 if((b.username||'').trim()!==expectedUser||!equalHash(candidate,expectedHash)){
 await db.update(viewerAttempts).set({failures:sql`${viewerAttempts.failures}+1`,lockedUntil:attempt.failures>=4?Date.now()+60000:0}).where(eq(viewerAttempts.id,attemptId));return json({error:'اسم المستخدم أو كلمة المرور غير صحيحة.'},401);
 }
 if(pendingReset){
 await db.batch([db.insert(namedAdminPassword).values({id:1,salt,passwordHash:expectedHash}).onConflictDoUpdate({target:namedAdminPassword.id,set:{salt,passwordHash:expectedHash}}),db.insert(adminCredentialRevision).values({id:1,revision:vars.PROJECT_ADMIN_CREDENTIAL_REVISION!}).onConflictDoUpdate({target:adminCredentialRevision.id,set:{revision:vars.PROJECT_ADMIN_CREDENTIAL_REVISION!}}),db.delete(projectSessions).where(eq(projectSessions.role,'admin_user')),db.insert(auditEvents).values({id:crypto.randomUUID(),entryId:'access:project-admin',action:'admin_credentials_reset',actorId:'project-admin',actorName:'إدارة المشروع',occurredAt:new Date().toISOString(),reason:'استعادة بيانات دخول الإدارة'})]);
 }
 if(adminLogin&&!savedAdmin){
 await db.insert(namedAdminPassword).values({id:1,salt,passwordHash:expectedHash}).onConflictDoNothing();
 const [current]=await db.select().from(namedAdminPassword).where(eq(namedAdminPassword.id,1));
 if(!equalHash(await hashPassword(b.password||'',current.salt),current.passwordHash))return json({error:'أعد تسجيل الدخول بكلمة المرور الحالية.'},401);
 }
 await db.update(viewerAttempts).set({failures:0,lockedUntil:0}).where(eq(viewerAttempts.id,attemptId));
 const token=randomToken();await db.delete(projectSessions).where(lt(projectSessions.expires,Date.now()));await db.insert(projectSessions).values({tokenHash:await digest(token),expires:Date.now()+43200000,role:adminLogin?'admin_user':'viewer'});
 await recordAccess(request,'login',expectedUser,adminLogin?'project-admin':'legacy-owner');
 return json({ok:true,role:adminLogin?'admin':'viewer'},200,cookieValue(token,request));
 }
 const role=await projectRole(request);if(!role)return json({error:'سجّل الدخول بحساب الإدارة أولًا.'},401);if(role!=='admin')return json({error:'حساب للاطلاع فقط. إعدادات المشروع متاحة للمدير فقط.'},403);const config=await lockConfig();
 if(b.action==='change'&&(await projectSession(request))?.role==='admin_user'){
 if(!b.newPassword)return json({error:'اكتب كلمة المرور الجديدة.'},400);
 const [named]=await db.select().from(namedAdminPassword).where(eq(namedAdminPassword.id,1));
 await db.insert(viewerAttempts).values({id:2}).onConflictDoNothing();
 const [attempt]=await db.select().from(viewerAttempts).where(eq(viewerAttempts.id,2));
 if(attempt.lockedUntil>Date.now())return json({error:'محاولات كثيرة. انتظر دقيقة وحاول مرة أخرى.'},429);
 if(!named||!equalHash(await hashPassword(b.password||'',named.salt),named.passwordHash)){
 await db.update(viewerAttempts).set({failures:sql`${viewerAttempts.failures}+1`,lockedUntil:attempt.failures>=4?Date.now()+60000:0}).where(eq(viewerAttempts.id,2));return json({error:'كلمة المرور الحالية غير صحيحة.'},401);
 }
 const salt=randomToken();await db.batch([db.update(namedAdminPassword).set({salt,passwordHash:await hashPassword(b.newPassword,salt)}).where(eq(namedAdminPassword.id,1)),db.delete(projectSessions).where(eq(projectSessions.role,'admin_user')),db.update(viewerAttempts).set({failures:0,lockedUntil:0}).where(eq(viewerAttempts.id,2))]);
 const token=randomToken();await db.insert(projectSessions).values({tokenHash:await digest(token),expires:Date.now()+43200000,role:'admin_user'});return json({ok:true,role:'admin'},200,cookieValue(token,request));
 }
 if(b.action==='setup'){
 if(config)return json({error:'تم تعيين كلمة مرور بالفعل. افتح المشروع بكلمة المرور.'},409);
 if(!b.newPassword)return json({error:'اكتب كلمة مرور من ٨ أحرف على الأقل.'},400);
 const salt=randomToken(),passwordHash=await hashPassword(b.newPassword,salt);
 const added=await db.insert(projectLock).values({id:1,salt,passwordHash}).onConflictDoNothing().returning({id:projectLock.id});
 if(!added.length)return json({error:'تم تعيين كلمة مرور بالفعل.'},409);
 }else{
 if(!config)return json({error:'عيّن كلمة مرور المشروع أولًا.'},400);
 if(config.lockedUntil>Date.now())return json({error:'محاولات كثيرة. انتظر دقيقة وحاول مرة أخرى.'},429);
 if(!b.password||!equalHash(await hashPassword(b.password,config.salt),config.passwordHash)){
 await db.update(projectLock).set({failures:sql`${projectLock.failures}+1`,lockedUntil:config.failures>=4?Date.now()+60000:0}).where(eq(projectLock.id,1));
 return json({error:'كلمة المرور غير صحيحة.'},401);
 }
 if(b.action==='change'){
 if(!await projectUnlocked(request))return json({error:'افتح المشروع قبل تغيير كلمة المرور.'},401);
 if(!b.newPassword)return json({error:'اكتب كلمة المرور الجديدة.'},400);
 const salt=randomToken();await db.batch([db.update(projectLock).set({salt,passwordHash:await hashPassword(b.newPassword,salt),failures:0,lockedUntil:0}).where(eq(projectLock.id,1)),db.delete(projectSessions)]);
 }else await db.update(projectLock).set({failures:0,lockedUntil:0}).where(eq(projectLock.id,1));
 }
 const token=randomToken();await db.delete(projectSessions).where(lt(projectSessions.expires,Date.now()));await db.insert(projectSessions).values({tokenHash:await digest(token),expires:Date.now()+43200000,role:'admin'});
 await recordAccess(request,'unlock',(await projectIdentity(request))?.name||'إدارة المشروع','project-admin');
 return json({ok:true},200,cookieValue(token,request));
 }catch{return json({error:'تعذر تنفيذ الطلب. حاول مرة أخرى.'},500)}
}
