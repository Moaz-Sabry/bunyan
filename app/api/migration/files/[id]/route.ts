import {env} from 'cloudflare:workers';
import {getDb} from '../../../../../db';
import {attachments} from '../../../../../db/schema';
import {eq} from 'drizzle-orm';
import {requireAdmin} from '../../../../../lib/project-lock';
export async function GET(request:Request,context:{params:Promise<{id:string}>}){
 const denied=await requireAdmin(request);if(denied)return denied;
 const {id}=await context.params;const [file]=await getDb().select().from(attachments).where(eq(attachments.id,id));
 if(!file)return new Response(null,{status:404});
 const object=await env.BUCKET?.get(file.objectKey);
 if(!object||object.size!==file.size)return Response.json({error:'تعذر قراءة المستند الأصلي كاملًا.'},{status:409});
 return new Response(object.body,{headers:{'Content-Type':'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
