import {getDb} from '../../../db';
import {entries,entryComments} from '../../../db/schema';
import {requireUnlocked} from '../../../lib/project-lock';
import {projectRole} from '../../../lib/project-role';
import {auditActor} from '../../../lib/audit';
import {eq,and,isNull,asc,desc} from 'drizzle-orm';
import {z} from 'zod';
const headers={'Cache-Control':'no-store'};
export async function GET(request:Request){try{const denied=await requireUnlocked(request);if(denied)return denied;const entryId=new URL(request.url).searchParams.get('entryId');if(!entryId)return Response.json(await getDb().select({id:entryComments.id,entryId:entryComments.entryId,body:entryComments.body,authorRole:entryComments.authorRole,authorName:entryComments.authorName,createdAt:entryComments.createdAt}).from(entryComments).innerJoin(entries,eq(entries.id,entryComments.entryId)).where(isNull(entries.deletedAt)).orderBy(desc(entryComments.createdAt)).limit(100),{headers});return Response.json(await getDb().select().from(entryComments).where(eq(entryComments.entryId,entryId)).orderBy(asc(entryComments.createdAt)),{headers})}catch{return Response.json({error:'تعذر تحميل الاستفسارات.'},{status:500,headers})}}
export async function POST(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403});
 try{const denied=await requireUnlocked(request);if(denied)return denied;
 const p=z.object({entryId:z.string().min(1).max(100),body:z.string().trim().min(1).max(1000)}).safeParse(await request.json());if(!p.success)return Response.json({error:'اكتب استفسارًا أو ردًا حتى 1000 حرف.'},{status:400,headers});
 const db=getDb();if(!(await db.select({id:entries.id}).from(entries).where(and(eq(entries.id,p.data.entryId),isNull(entries.deletedAt)))).length)return Response.json({error:'العملية غير موجودة.'},{status:404,headers});
 const role=await projectRole(request),value={id:crypto.randomUUID(),entryId:p.data.entryId,body:p.data.body,authorRole:role!,authorName:role==='viewer'?'المالك':auditActor(),createdAt:new Date().toISOString()};
 await db.insert(entryComments).values(value);return Response.json(value,{headers});
 }catch{return Response.json({error:'تعذر إرسال الرسالة. حاول مرة أخرى.'},{status:500,headers})}
}
