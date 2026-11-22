import {stampEntryActor} from '../../../../lib/audit-entry-actor';
import {getDb} from '../../../../db';
import {entries} from '../../../../db/schema';
import {requireAdmin} from '../../../../lib/project-lock';
import {projectIdentity} from '../../../../lib/project-role';
import {eq,and,isNull} from 'drizzle-orm';
import {z} from 'zod';
export async function POST(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403});
 const denied=await requireAdmin(request);if(denied)return denied;
 const p=z.object({id:z.string().min(1),version:z.number().int().nonnegative(),reviewed:z.boolean(),confirmed:z.literal(true)}).safeParse(await request.json());
 if(!p.success)return Response.json({error:'راجع بيانات العملية.'},{status:400});
 const b=p.data,now=new Date().toISOString(),identity=(await projectIdentity(request))!,actor=identity.name,db=getDb();
 const [updated]=await db.batch([db.update(entries).set({reviewStatus:b.reviewed?'reviewed':'pending',reviewedAt:b.reviewed?now:null,reviewedBy:b.reviewed?actor:null,updatedAt:now,updatedBy:actor,changeReason:b.reviewed?'مراجعة العملية':'إعادة فتح المراجعة',version:b.version+1}).where(and(eq(entries.id,b.id),eq(entries.version,b.version),isNull(entries.deletedAt))).returning(),stampEntryActor(db,b.id,now,identity)]);const v=updated[0];
 return v?Response.json(v):Response.json({error:'العملية اتغيرت. حدّث البيانات قبل المراجعة.'},{status:409});
}
