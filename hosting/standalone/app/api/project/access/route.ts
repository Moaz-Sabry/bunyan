import {authorizeLoginDevice,deviceBlockedResponse,type DeviceAccess} from '../../../../lib/device-access';
import {safeTrackAccountDevice,attachDeviceCookie} from '../../../../lib/account-devices';
import {accessMetadata} from '../../../../lib/access-metadata';
import {env} from '../../../../lib/runtime-env';
import {projectSession,projectIdentity} from '../../../../lib/project-role';
import {getDb} from '../../../../db';
import {auditEvents,projectSessions,namedAdminPassword,projectUsers,adminCredentialRevision,accountCredentials,legacyOwnerAccess} from '../../../../db/schema';
import {eq,and,lt,notExists} from 'drizzle-orm';
import {z} from 'zod';
import {sessionCookie,digest,randomToken,hashPassword,verifyPassword,passwordNeedsUpgrade,cookieValue,sessionLifetimeMs} from '../../../../lib/auth-crypto';
import {reserveLogin,finishLogin,cleanLoginBuckets} from '../../../../lib/login-limiter';
import {administratorName} from '../../../../lib/admin-name';
const json=(body:unknown,status=200,cookie?:string)=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...(status===429?{'Retry-After':'60'}:{}),...(cookie?{'Set-Cookie':cookie}:{})}});
const invalid=()=>json({error:'اسم المستخدم أو كلمة المرور غير صحيحة.'},401);
const limited=()=>json({error:'محاولات كثيرة من هذا الاتصال. انتظر دقيقة وحاول مرة أخرى.'},429);
async function recordAccess(request:Request,action:string,actorName:string,userId:string){await getDb().insert(auditEvents).values({id:crypto.randomUUID(),entryId:'access:'+userId,action,actorId:userId,metadataJson:JSON.stringify(accessMetadata(request,action==='logout'?'خروج من الحساب':'كلمة مرور الحساب')),occurredAt:new Date().toISOString(),actorName,reason:'',beforeJson:null,afterJson:null})}
async function issueSession(request:Request,role:string,userId:string|null,name:string,key:string,preauthorized?:DeviceAccess){
 const actor={id:userId||(role==='admin_user'?'project-admin':'legacy-owner'),name},device=preauthorized||await authorizeLoginDevice(request,actor);if(!device.approved)return deviceBlockedResponse(device);
 const db=getDb(),token=randomToken();await db.delete(projectSessions).where(lt(projectSessions.expires,Date.now()));
 await db.insert(projectSessions).values({tokenHash:await digest(token),expires:Date.now()+sessionLifetimeMs,role,userId,deviceId:device.deviceId,deviceRequired:true});
 await finishLogin(key);await cleanLoginBuckets();await recordAccess(request,'login',name,userId|| (role==='admin_user'?'project-admin':'legacy-owner'));
 const response=json({ok:true,role:role==='admin_user'?'admin':role==='viewer'?'viewer':'user'},200,cookieValue(token,request));
 const tracked=await safeTrackAccountDevice(request,actor,{loginMethod:'password'});return attachDeviceCookie(response,{id:device.deviceId,cookie:device.cookie||tracked?.cookie});
}
export async function GET(request:Request){try{const identity=await projectIdentity(request),response=json({configured:true,unlocked:!!identity,role:identity?.role||null,identity,viewerAvailable:!!env.PROJECT_VIEWER_PASSWORD_HASH});return identity?attachDeviceCookie(response,await safeTrackAccountDevice(request,identity)):response}catch{return json({error:'تعذر الاتصال بالمشروع. أعد المحاولة.'},500)}}
export async function POST(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403});
 try{
 const parsed=z.object({action:z.enum(['setup','unlock','lock','change','viewer-login','login']),password:z.string().max(128).optional(),username:z.string().max(100).optional(),newPassword:z.string().min(8).max(128).optional()}).safeParse(await request.json());
 if(!parsed.success)return json({error:'راجع البيانات. كلمة المرور الجديدة لا تقل عن ٨ أحرف.'},400);
 const b=parsed.data,db=getDb();
 if(b.action==='setup'||b.action==='unlock')return json({error:'استخدم اسم المستخدم وكلمة مرور الحساب.'},410);
 if(b.action==='lock'){
  const actor=await projectIdentity(request);if(actor)await recordAccess(request,'logout',actor.name,actor.id);
  const token=sessionCookie(request);if(token)await db.delete(projectSessions).where(eq(projectSessions.tokenHash,await digest(token)));
  return json({ok:true},200,cookieValue('',request,true));
 }
 if(b.action==='change'){
  const actor=await projectIdentity(request),session=await projectSession(request);
  if(!actor)return json({error:'سجّل الدخول أولًا.'},401);
  if(actor.role!=='admin'||session?.role!=='admin_user')return json({error:'تغيير كلمة مرور الإدارة متاح للمدير فقط.'},403);
  if(!b.newPassword)return json({error:'اكتب كلمة المرور الجديدة.'},400);
  const key=await reserveLogin(request,actor.id,'change-password');if(!key)return limited();
  const [old]=await db.select().from(namedAdminPassword).where(eq(namedAdminPassword.id,1));
  if(!old||!await verifyPassword(b.password||'',old.salt,old.passwordHash))return json({error:'كلمة المرور الحالية غير صحيحة.'},401);
  const salt=randomToken(),passwordHash=await hashPassword(b.newPassword,salt);
  const result=await db.batch([db.update(namedAdminPassword).set({salt,passwordHash}).where(and(eq(namedAdminPassword.id,1),eq(namedAdminPassword.passwordHash,old.passwordHash))).returning({id:namedAdminPassword.id}),db.delete(projectSessions).where(eq(projectSessions.role,'admin_user'))]);
  if(!result[0].length)return json({error:'بيانات الدخول اتغيرت. أعد تسجيل الدخول.'},409);
  await recordAccess(request,'password_change',actor.name,actor.id);
  return issueSession(request,'admin_user',null,actor.name,key);
 }
 const username=(b.username||'').trim().toLowerCase(),password=b.password||'';
 const key=await reserveLogin(request,username);if(!key)return limited();
 const [user]=await db.select().from(projectUsers).where(eq(projectUsers.username,username));
 if(user){
  if(!user.active||(await db.select({id:auditEvents.id}).from(auditEvents).where(and(eq(auditEvents.entryId,'user:'+user.id),eq(auditEvents.action,'user_delete'))).limit(1)).length)return invalid();
  if(!await verifyPassword(password,user.salt,user.passwordHash))return invalid();
  const loginDevice=await authorizeLoginDevice(request,{id:user.id,name:user.name});if(!loginDevice.approved)return deviceBlockedResponse(loginDevice);
  if(passwordNeedsUpgrade(user.passwordHash)){
   const salt=randomToken(),passwordHash=await hashPassword(password,salt);
   const updated=await db.update(projectUsers).set({salt,passwordHash,failures:0,lockedUntil:0}).where(and(eq(projectUsers.id,user.id),eq(projectUsers.passwordHash,user.passwordHash),eq(projectUsers.active,true))).returning({id:projectUsers.id});
   if(!updated.length){const [current]=await db.select().from(projectUsers).where(eq(projectUsers.id,user.id));if(!current?.active||!await verifyPassword(password,current.salt,current.passwordHash))return invalid()}
  }
  const response=await issueSession(request,'user',user.id,user.name,key,loginDevice);
  if(!response.ok)return response;const body=await response.json();return Response.json({...body,role:user.canAdd||user.canEdit?'editor':'viewer'},{status:response.status,headers:response.headers});
 }
 const adminLogin=b.action==='login'&&username===(env.PROJECT_ADMIN_USERNAME||'').trim().toLowerCase();
 if(adminLogin){
  const [saved]=await db.select().from(namedAdminPassword).where(eq(namedAdminPassword.id,1));
  const [revision]=env.PROJECT_ADMIN_CREDENTIAL_REVISION?await db.select().from(adminCredentialRevision).where(eq(adminCredentialRevision.id,1)):[];
  const reset=!!env.PROJECT_ADMIN_CREDENTIAL_REVISION&&revision?.revision!==env.PROJECT_ADMIN_CREDENTIAL_REVISION;
  const salt=reset?env.PROJECT_ADMIN_LOGIN_SALT:saved?.salt||env.PROJECT_ADMIN_LOGIN_SALT;
  const expected=reset?env.PROJECT_ADMIN_LOGIN_HASH:saved?.passwordHash||env.PROJECT_ADMIN_LOGIN_HASH;
  if(!salt||!expected)return json({error:'تعذر تسجيل الدخول بهذا الحساب.'},503);
  if(!await verifyPassword(password,salt,expected))return invalid();
  const loginDevice=await authorizeLoginDevice(request,{id:'project-admin',name:administratorName()});if(!loginDevice.approved)return deviceBlockedResponse(loginDevice);
  if(reset){
   const nextSalt=randomToken(),nextHash=await hashPassword(password,nextSalt),version=env.PROJECT_ADMIN_CREDENTIAL_REVISION!;
   await db.batch([db.insert(namedAdminPassword).values({id:1,salt:nextSalt,passwordHash:nextHash}).onConflictDoUpdate({target:namedAdminPassword.id,set:{salt:nextSalt,passwordHash:nextHash},setWhere:notExists(db.select({id:adminCredentialRevision.id}).from(adminCredentialRevision).where(and(eq(adminCredentialRevision.id,1),eq(adminCredentialRevision.revision,version))))}),db.insert(adminCredentialRevision).values({id:1,revision:version}).onConflictDoUpdate({target:adminCredentialRevision.id,set:{revision:version}}),db.delete(projectSessions).where(eq(projectSessions.role,'admin_user'))]);
  }else if(!saved){const nextSalt=randomToken();await db.insert(namedAdminPassword).values({id:1,salt:nextSalt,passwordHash:await hashPassword(password,nextSalt)}).onConflictDoNothing()}
  else if(passwordNeedsUpgrade(saved.passwordHash)){const nextSalt=randomToken();await db.update(namedAdminPassword).set({salt:nextSalt,passwordHash:await hashPassword(password,nextSalt)}).where(and(eq(namedAdminPassword.id,1),eq(namedAdminPassword.passwordHash,saved.passwordHash)))}
  const [current]=await db.select().from(namedAdminPassword).where(eq(namedAdminPassword.id,1));
  if(!current||!await verifyPassword(password,current.salt,current.passwordHash))return invalid();
  return issueSession(request,'admin_user',null,administratorName(),key,loginDevice);
 }
 const [managedOwner]=await db.select({id:projectUsers.id}).from(projectUsers).where(eq(projectUsers.id,'legacy-owner'));
 if(managedOwner||username!==(env.PROJECT_VIEWER_USERNAME||'').trim().toLowerCase()||!env.PROJECT_VIEWER_PASSWORD_SALT||!env.PROJECT_VIEWER_PASSWORD_HASH){await hashPassword(password,'unavailable-account');return invalid()}
 const configuration=await digest(username+'\n'+env.PROJECT_VIEWER_PASSWORD_SALT+'\n'+env.PROJECT_VIEWER_PASSWORD_HASH);
 const [savedOwner]=await db.select().from(accountCredentials).where(eq(accountCredentials.subject,'legacy-owner'));
 const expected=savedOwner?.configuration===configuration?savedOwner:null;
 const salt=expected?.salt||env.PROJECT_VIEWER_PASSWORD_SALT,hash=expected?.passwordHash||env.PROJECT_VIEWER_PASSWORD_HASH;
 if(!await verifyPassword(password,salt,hash))return invalid();
 const [owner]=await db.select().from(legacyOwnerAccess).where(eq(legacyOwnerAccess.id,1));if(owner&&!owner.active)return invalid();
 const loginDevice=await authorizeLoginDevice(request,{id:'legacy-owner',name:owner?.name||env.PROJECT_VIEWER_USERNAME||'المالك'});if(!loginDevice.approved)return deviceBlockedResponse(loginDevice);
 if(!expected||passwordNeedsUpgrade(hash)){const nextSalt=randomToken(),nextHash=await hashPassword(password,nextSalt);await db.insert(accountCredentials).values({subject:'legacy-owner',salt:nextSalt,passwordHash:nextHash,configuration}).onConflictDoUpdate({target:accountCredentials.subject,set:{salt:nextSalt,passwordHash:nextHash,configuration}})}
 return issueSession(request,'viewer',null,owner?.name||env.PROJECT_VIEWER_USERNAME||'المالك',key,loginDevice);
 }catch{return json({error:'تعذر تنفيذ الطلب. حاول مرة أخرى.'},500)}
}
