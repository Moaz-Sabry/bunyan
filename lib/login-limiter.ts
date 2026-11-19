import {getDb} from '../db';import {loginBuckets} from '../db/schema';import {sql,lt,eq} from 'drizzle-orm';import {digest} from './auth-crypto';import {env} from './runtime-env';
const windowMs=60000;
let cleanupAfter=0;
export function clientAddress(request:Request){
 // Vercel supplies this header; caller-controlled generic forwarding headers are ignored.
 const value=env.VERCEL==='1'?(request.headers.get('x-vercel-forwarded-for')||request.headers.get('x-forwarded-for')):env.CF_PAGES==='1'?request.headers.get('cf-connecting-ip'):null;
 return value?.split(',')[0].trim().slice(0,100)||'local';
}
async function reserve(key:string,limit:number,now:number){
 const [row]=await getDb().insert(loginBuckets).values({key,attempts:1,startedAt:now}).onConflictDoUpdate({target:loginBuckets.key,set:{attempts:sql`CASE WHEN ${loginBuckets.startedAt}<=${now-windowMs} THEN 1 ELSE ${loginBuckets.attempts}+1 END`,startedAt:sql`CASE WHEN ${loginBuckets.startedAt}<=${now-windowMs} THEN ${now} ELSE ${loginBuckets.startedAt} END`},setWhere:sql`${loginBuckets.startedAt}<=${now-windowMs} OR ${loginBuckets.attempts}<${limit}`}).returning({key:loginBuckets.key});
 return !!row;
}
export async function reserveLogin(request:Request,username:string,purpose='login'){
 const address=clientAddress(request),now=Date.now();const ipKey='ip:'+await digest(address),key=purpose+':'+await digest(address+'\n'+username.normalize('NFKC').trim().toLowerCase());
 if(now>=cleanupAfter){cleanupAfter=now+windowMs;await cleanLoginBuckets()}
 // Count admissions before hashing so parallel guesses cannot all pass a stale read.
 if(!await reserve(ipKey,60,now)||!await reserve(key,5,now))return null;
 return key;
}
export async function finishLogin(key:string){await getDb().delete(loginBuckets).where(eq(loginBuckets.key,key))}
export async function cleanLoginBuckets(){await getDb().delete(loginBuckets).where(lt(loginBuckets.startedAt,Date.now()-3600000))}
