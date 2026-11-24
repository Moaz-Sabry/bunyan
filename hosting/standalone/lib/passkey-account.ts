import {getDb} from '../db';
import {projectUsers,legacyOwnerAccess,namedAdminPassword,auditEvents,adminCredentialRevision,accountCredentials} from '../db/schema';
import {eq,and} from 'drizzle-orm';
import {env} from './runtime-env';
import {digest,verifyPassword} from './auth-crypto';
import {administratorName} from './admin-name';
export async function passkeyAccount(id:string){
 const db=getDb();
 const [user]=await db.select().from(projectUsers).where(eq(projectUsers.id,id));
 if((await db.select({id:auditEvents.id}).from(auditEvents).where(and(eq(auditEvents.entryId,'user:'+id),eq(auditEvents.action,'user_delete'))).limit(1)).length)return null;
 if(user){if(!user.active)return null;return {id,name:user.name,username:user.username,role:'user',userId:id,version:await digest(user.username+'\n'+user.passwordHash),salt:user.salt,hash:user.passwordHash}}
 if(id==='project-admin'){
  const [saved]=await db.select().from(namedAdminPassword).where(eq(namedAdminPassword.id,1));
  const [revision]=await db.select().from(adminCredentialRevision).where(eq(adminCredentialRevision.id,1));
  if(env.PROJECT_ADMIN_CREDENTIAL_REVISION&&revision?.revision!==env.PROJECT_ADMIN_CREDENTIAL_REVISION)return null;
  const salt=saved?.salt||env.PROJECT_ADMIN_LOGIN_SALT,hash=saved?.passwordHash||env.PROJECT_ADMIN_LOGIN_HASH;
  if(!salt||!hash)return null;
  return {id,name:administratorName(),username:env.PROJECT_ADMIN_USERNAME||'admin',role:'admin_user',userId:null,version:await digest(hash+'\n'+(env.PROJECT_ADMIN_USERNAME||'')+'\n'+(env.PROJECT_ADMIN_CREDENTIAL_REVISION||'')),salt,hash};
 }
 if(id==='legacy-owner'){
  const [settings]=await db.select().from(legacyOwnerAccess).where(eq(legacyOwnerAccess.id,1));if(settings&&!settings.active)return null;
  const username=env.PROJECT_VIEWER_USERNAME,salt=env.PROJECT_VIEWER_PASSWORD_SALT,hash=env.PROJECT_VIEWER_PASSWORD_HASH;if(!username||!salt||!hash)return null;
  const configuration=await digest(username.trim().toLowerCase()+'\n'+salt+'\n'+hash);
  const [saved]=await db.select().from(accountCredentials).where(eq(accountCredentials.subject,id));
  const current=saved?.configuration===configuration?saved:{salt,passwordHash:hash};
  return {id,name:settings?.name||'المالك',username,role:'viewer',userId:null,version:await digest(configuration+'\n'+current.passwordHash),salt:current.salt,hash:current.passwordHash};
 }
 return null;
}
export async function confirmPasskeyPassword(account:NonNullable<Awaited<ReturnType<typeof passkeyAccount>>>,password:string){return verifyPassword(password,account.salt,account.hash)}
export async function passkeyUserHandle(id:string){return new TextEncoder().encode(await digest('bunyan-passkey:'+id))}
