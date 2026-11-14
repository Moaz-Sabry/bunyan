import {createHash,timingSafeEqual} from 'node:crypto';
import {getDb} from '../../../../db';
import {attachmentObjects} from '../../../../db/schema';
import {eq} from 'drizzle-orm';
export const runtime='nodejs';
export async function POST(request:Request){
 const expected=process.env.BUNYAN_MIGRATION_TOKEN,token=request.headers.get('authorization')?.replace(/^Bearer /,'');
 if(!expected||!token||Buffer.byteLength(token)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(token),Buffer.from(expected)))return new Response(null,{status:404});
 try{const raw=await request.text();if(Buffer.byteLength(raw)>4000000)return new Response(null,{status:413});const file=JSON.parse(raw);if(typeof file.objectKey!=='string'||file.objectKey.length>1000||typeof file.dataBase64!=='string'||!Number.isSafeInteger(file.size)||file.size<0||typeof file.sha256!=='string')return new Response(null,{status:400});
 const bytes=Buffer.from(file.dataBase64,'base64');if(bytes.length!==file.size||createHash('sha256').update(bytes).digest('hex')!==file.sha256)return new Response(null,{status:400});
 const db=getDb();await db.insert(attachmentObjects).values({objectKey:file.objectKey,dataBase64:file.dataBase64,size:file.size,sha256:file.sha256}).onConflictDoNothing();const [stored]=await db.select({size:attachmentObjects.size,sha256:attachmentObjects.sha256}).from(attachmentObjects).where(eq(attachmentObjects.objectKey,file.objectKey));if(stored.sha256!==file.sha256||stored.size!==file.size)return new Response(null,{status:409});
 return Response.json({ok:true,sha256:stored.sha256},{headers:{'Cache-Control':'no-store'}});
 }catch{return new Response(null,{status:409})}
}
