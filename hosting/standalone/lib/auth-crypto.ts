const encoder=new TextEncoder();
export const cookieName='bunyan_project_session';
export const sessionLifetimeSeconds=20*24*60*60;
export const sessionLifetimeMs=sessionLifetimeSeconds*1000;
export const randomToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
export const digest=async (v:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(v))),b=>b.toString(16).padStart(2,'0')).join('');
export const passwordIterations=600000;
async function derive(password:string,salt:string,iterations:number){const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoder.encode(salt),iterations,hash:'SHA-256'},key,256);return Array.from(new Uint8Array(bits),b=>b.toString(16).padStart(2,'0')).join('')}
export async function hashPassword(password:string,salt:string){return `pbkdf2-sha256$${passwordIterations}$${await derive(password,salt,passwordIterations)}`}
export const passwordNeedsUpgrade=(stored:string)=>{const match=/^pbkdf2-sha256\$(\d+)\$[a-f0-9]{64}$/.exec(stored);return !match||Number(match[1])<passwordIterations};
export async function verifyPassword(password:string,salt:string,stored:string){
 if(/^[a-f0-9]{64}$/i.test(stored))return equalHash(await derive(password,salt,100000),stored.toLowerCase());
 const parts=/^pbkdf2-sha256\$(\d+)\$([a-f0-9]{64})$/.exec(stored);if(!parts)return false;
 const iterations=Number(parts[1]);if(iterations<100000||iterations>2000000)return false;
 return equalHash(await derive(password,salt,iterations),parts[2]);
}
export function sessionCookie(request:Request){return request.headers.get('cookie')?.split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1)||''}
export function cookieValue(token:string,request:Request,clear=false){return `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${clear?0:sessionLifetimeSeconds}${new URL(request.url).protocol==='https:'?'; Secure':''}`}
export function equalHash(a:string,b:string){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}
