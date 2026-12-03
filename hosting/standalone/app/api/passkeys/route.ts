import {authorizeLoginDevice,deviceBlockedResponse} from '../../../lib/device-access';
import {safeTrackAccountDevice,attachDeviceCookie} from '../../../lib/account-devices';
import {accessMetadata} from '../../../lib/access-metadata';
import {generateRegistrationOptions,verifyRegistrationResponse,generateAuthenticationOptions,verifyAuthenticationResponse,type RegistrationResponseJSON,type AuthenticationResponseJSON} from '@simplewebauthn/server';
import {getDb} from '../../../db';
import {passkeys,passkeyChallenges,projectSessions,auditEvents} from '../../../db/schema';
import {eq,and,lt,gt} from 'drizzle-orm';
import {projectIdentity} from '../../../lib/project-role';
import {digest,randomToken,cookieValue,sessionLifetimeMs} from '../../../lib/auth-crypto';
import {reserveLogin,finishLogin} from '../../../lib/login-limiter';
import {passkeyAccount,confirmPasskeyPassword,passkeyUserHandle} from '../../../lib/passkey-account';
import {z} from 'zod';
const cookieName='bunyan_passkey_challenge';
const json=(body:unknown,status=200,cookie?:string)=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...(cookie?{'Set-Cookie':cookie}:{})}});
function config(request:Request){const url=new URL(request.url);if(url.origin!=='https://bunyan-pi-gilt.vercel.app'&&!(process.env.NODE_ENV!=='production'&&url.hostname==='localhost'))throw Error('origin');return {rpID:url.hostname,origin:url.origin}}
function challengeCookie(token:string,request:Request){return `${cookieName}=${token}; Path=/api/passkeys; HttpOnly; SameSite=Strict; Max-Age=300${new URL(request.url).protocol==='https:'?'; Secure':''}`}
async function saveChallenge(request:Request,challenge:string,purpose:string,userId:string|null=null,credentialVersion:string|null=null){const token=randomToken(),db=getDb();await db.delete(passkeyChallenges).where(lt(passkeyChallenges.expires,Date.now()));await db.insert(passkeyChallenges).values({id:await digest(token),challenge,purpose,userId,credentialVersion,expires:Date.now()+300000});return challengeCookie(token,request)}
async function consumeChallenge(request:Request,purpose:string){const token=request.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1)||'';if(!/^[a-f0-9]{64}$/.test(token))return null;const [row]=await getDb().delete(passkeyChallenges).where(and(eq(passkeyChallenges.id,await digest(token)),eq(passkeyChallenges.purpose,purpose),gt(passkeyChallenges.expires,Date.now()))).returning();return row||null}
export async function GET(request:Request){try{const identity=await projectIdentity(request);if(!identity)return json({error:'سجّل الدخول أولًا.'},401);const account=await passkeyAccount(identity.id);if(!account)return json({error:'الحساب غير متاح.'},403);const items=await getDb().select({id:passkeys.id,createdAt:passkeys.createdAt}).from(passkeys).where(and(eq(passkeys.userId,identity.id),eq(passkeys.credentialVersion,account.version)));return json({items})}catch{return json({error:'تعذر تحميل طرق الدخول.'},503)}}
export async function POST(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return json({error:'الطلب غير مسموح.'},403);
 try{
 const {origin,rpID}=config(request),db=getDb();
 const parsed=z.object({action:z.enum(['register-options','register-verify','login-options','login-verify']),password:z.string().max(128).optional(),response:z.record(z.unknown()).optional()}).strict().safeParse(await request.json());if(!parsed.success)return json({error:'راجع بيانات الطلب.'},400);const b=parsed.data;
 const identity=b.action.startsWith('register')?await projectIdentity(request):null;
 if(b.action.startsWith('register')&&!identity)return json({error:'سجّل الدخول أولًا لتفعيل البصمة.'},401);
 const key=await reserveLogin(request,identity?.id||'passkey',b.action);if(!key)return json({error:'محاولات كثيرة. انتظر دقيقة وحاول مرة أخرى.'},429);
 if(b.action==='register-options'){
  const account=await passkeyAccount(identity!.id);if(!account||!await confirmPasskeyPassword(account,b.password||''))return json({error:'كلمة المرور الحالية غير صحيحة.'},401);
  const existing=await db.select({id:passkeys.id}).from(passkeys).where(and(eq(passkeys.userId,account.id),eq(passkeys.credentialVersion,account.version)));if(existing.length>=10)return json({error:'وصلت للحد الأقصى. احذف طريقة دخول قديمة أولًا.'},400);
  const options=await generateRegistrationOptions({rpName:'بُنيان',rpID,userID:await passkeyUserHandle(account.id),userName:account.username,userDisplayName:account.name,attestationType:'none',preferredAuthenticatorType:'localDevice',excludeCredentials:existing.map(x=>({id:x.id})),authenticatorSelection:{residentKey:'required',userVerification:'required',authenticatorAttachment:'platform'}});
  return json({options},200,await saveChallenge(request,options.challenge,'register',account.id,account.version));
 }
 if(b.action==='register-verify'){
  const saved=await consumeChallenge(request,'register'),account=await passkeyAccount(identity!.id);
  if(!saved||!account||saved.userId!==account.id||saved.credentialVersion!==account.version||!b.response)return json({error:'انتهى طلب التفعيل. حاول مرة أخرى.'},400);
  const result=await verifyRegistrationResponse({response:b.response as unknown as RegistrationResponseJSON,expectedChallenge:saved.challenge,expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true});
  if(!result.verified||!result.registrationInfo)return json({error:'لم يكتمل التحقق من الجهاز.'},400);
  const credential=result.registrationInfo.credential,device=await safeTrackAccountDevice(request,identity!,{passkeyId:credential.id});
  await db.insert(passkeys).values({id:credential.id,userId:account.id,publicKey:Buffer.from(credential.publicKey).toString('base64'),counter:credential.counter,credentialVersion:account.version,createdAt:new Date().toISOString(),deviceId:device?.id||null});
  try{await db.insert(auditEvents).values({id:crypto.randomUUID(),entryId:'access:'+account.id,action:'passkey_register',actorId:account.id,actorName:account.name,metadataJson:JSON.stringify(accessMetadata(request,'تفعيل بصمة الجهاز')),occurredAt:new Date().toISOString(),reason:'تفعيل مفتاح دخول الجهاز'})}catch{console.warn('Bunyan passkey enrollment audit could not be recorded')}
  await finishLogin(key);return attachDeviceCookie(json({ok:true}),device);
 }
 if(b.action==='login-options'){
  const options=await generateAuthenticationOptions({rpID,userVerification:'required'});return json({options:{...options,hints:['client-device']}},200,await saveChallenge(request,options.challenge,'login'));
 }
 const saved=await consumeChallenge(request,'login'),response=b.response as unknown as AuthenticationResponseJSON|undefined;if(!saved||!response||typeof response.id!=='string')return json({error:'انتهى طلب الدخول. حاول مرة أخرى.'},400);
 const [credential]=await db.select().from(passkeys).where(eq(passkeys.id,response.id));if(!credential)return json({error:'طريقة الدخول غير مسجلة. استخدم كلمة المرور وفعّل البصمة من ملفك الشخصي.'},401);
 const account=await passkeyAccount(credential.userId);if(!account||account.version!==credential.credentialVersion)return json({error:'طريقة الدخول غير متاحة. استخدم كلمة المرور.'},401);
 const expectedHandle=Buffer.from(await passkeyUserHandle(account.id)).toString('base64url');if(response.response?.userHandle!==expectedHandle)return json({error:'تعذر التحقق من الحساب.'},401);
 const result=await verifyAuthenticationResponse({response,expectedChallenge:saved.challenge,expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true,credential:{id:credential.id,publicKey:new Uint8Array(Buffer.from(credential.publicKey,'base64')),counter:credential.counter}});
 if(!result.verified)return json({error:'تعذر التحقق من الجهاز.'},401);
 const loginDevice=await authorizeLoginDevice(request,{id:account.id,name:account.name});if(!loginDevice.approved)return deviceBlockedResponse(loginDevice);
 const updated=await db.update(passkeys).set({counter:result.authenticationInfo.newCounter}).where(and(eq(passkeys.id,credential.id),eq(passkeys.counter,credential.counter),eq(passkeys.credentialVersion,account.version))).returning({id:passkeys.id});if(!updated.length)return json({error:'تغيّرت طريقة الدخول. حاول مرة أخرى.'},409);
 const token=randomToken();await db.insert(projectSessions).values({tokenHash:await digest(token),expires:Date.now()+sessionLifetimeMs,role:account.role,userId:account.userId,deviceId:loginDevice.deviceId,deviceRequired:true});
 await db.insert(auditEvents).values({id:crypto.randomUUID(),entryId:'access:'+account.id,action:'login',actorId:account.id,actorName:account.name,metadataJson:JSON.stringify(accessMetadata(request,'بصمة الجهاز / مفتاح الدخول')),occurredAt:new Date().toISOString(),reason:'دخول بمفتاح الجهاز'});
 await finishLogin(key);const responseResult=json({ok:true,role:account.role==='admin_user'?'admin':'user'},200,cookieValue(token,request));
 const tracked=await safeTrackAccountDevice(request,{id:account.id,name:account.name},{loginMethod:'passkey',passkeyId:credential.id});return attachDeviceCookie(responseResult,{id:loginDevice.deviceId,cookie:loginDevice.cookie||tracked?.cookie});
 }catch{return json({error:'لم تكتمل العملية. حاول مرة أخرى أو استخدم كلمة المرور.'},400)}
}
export async function DELETE(request:Request){if(request.headers.get('origin')!==new URL(request.url).origin)return json({error:'الطلب غير مسموح.'},403);try{const identity=await projectIdentity(request);if(!identity)return json({error:'سجّل الدخول أولًا.'},401);const b=z.object({id:z.string().min(1).max(2048)}).strict().safeParse(await request.json());if(!b.success)return json({error:'راجع طريقة الدخول.'},400);const removed=await getDb().delete(passkeys).where(and(eq(passkeys.id,b.data.id),eq(passkeys.userId,identity.id))).returning({id:passkeys.id});return json({ok:!!removed.length})}catch{return json({error:'تعذر إزالة طريقة الدخول.'},503)}}
