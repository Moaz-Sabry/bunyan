import {getDb} from '../../../db';
import {workBudgets,contractorAgreements,customItems,entries,auditEvents} from '../../../db/schema';
import {requireAdmin,requireUnlocked} from '../../../lib/project-lock';
import {workItems,costKinds} from '../../../lib/categories';
import {projectIdentity} from '../../../lib/project-role';
import {auditActor} from '../../../lib/audit';
import {eq,and} from 'drizzle-orm';
import {z} from 'zod';
const headers={'Cache-Control':'no-store'};
const money=z.number().int().nonnegative().max(100000000000);
const input=z.discriminatedUnion('section',[
 z.object({section:z.literal('budget'),workItem:z.string().max(100),labor:money,materials:money,version:z.number().int().nonnegative().optional()}),
 z.object({section:z.literal('agreement'),id:z.string().max(100).optional(),party:z.string().trim().min(1).max(500),workItem:z.string().max(100),kind:z.enum(['مصنعيات','مشتريات']),agreed:money.refine(n=>n>0),notes:z.string().trim().max(1000),version:z.number().int().nonnegative().optional()})
]);
export async function GET(request:Request){try{const denied=await requireUnlocked(request);if(denied)return denied;const db=getDb();const [budgets,agreements]=await db.batch([db.select().from(workBudgets),db.select().from(contractorAgreements)]);return Response.json({budgets,agreements},{headers})}catch{return Response.json({error:'تعذر تحميل الميزانيات والاتفاقات.'},{status:500,headers})}}
export async function POST(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403});
 try{const denied=await requireAdmin(request);if(denied)return denied;const p=input.safeParse(await request.json());if(!p.success)return Response.json({error:'راجع المبالغ وبيانات الاتفاق.'},{status:400,headers});
 const b=p.data,db=getDb(),custom=await db.select().from(customItems);if(![...workItems,...custom.map(c=>c.name)].includes(b.workItem))return Response.json({error:'اختار بند أعمال موجود.'},{status:400,headers});
 const now=new Date().toISOString();
 if(b.section==='budget'){
  const [old]=await db.select().from(workBudgets).where(eq(workBudgets.workItem,b.workItem));
  if(old&&old.version!==b.version)return Response.json({error:'الميزانية اتغيّرت. حدّث البيانات قبل الحفظ.'},{status:409,headers});
  if(old){const updated=await db.update(workBudgets).set({labor:b.labor,materials:b.materials,version:old.version+1,updatedAt:now,updatedBy:auditActor()}).where(and(eq(workBudgets.workItem,b.workItem),eq(workBudgets.version,old.version))).returning();if(!updated.length)return Response.json({error:'حدّث البيانات قبل الحفظ.'},{status:409,headers});return Response.json(updated[0],{headers})}
  const added=await db.insert(workBudgets).values({workItem:b.workItem,labor:b.labor,materials:b.materials,updatedAt:now,updatedBy:auditActor()}).onConflictDoNothing().returning();return added.length?Response.json(added[0],{headers}):Response.json({error:'الميزانية موجودة بالفعل. حدّث البيانات.'},{status:409,headers});
 }
 if(b.id){const [old]=await db.select().from(contractorAgreements).where(eq(contractorAgreements.id,b.id));if(!old)return Response.json({error:'الاتفاق غير موجود.'},{status:404,headers});
  if(old.party!==b.party||old.workItem!==b.workItem||old.kind!==b.kind)return Response.json({error:'اسم الجهة والبند والتصنيف ثابتة للاتفاق. سجّل اتفاقًا منفصلًا للعمل الجديد.'},{status:400,headers});
  if(old.version!==b.version)return Response.json({error:'الاتفاق اتغيّر. حدّث البيانات.'},{status:409,headers});
  const updated=await db.update(contractorAgreements).set({agreed:b.agreed,notes:b.notes,updatedAt:now,version:old.version+1}).where(and(eq(contractorAgreements.id,b.id),eq(contractorAgreements.version,old.version))).returning();return updated.length?Response.json(updated[0],{headers}):Response.json({error:'حدّث البيانات قبل الحفظ.'},{status:409,headers});
 }
 const value={id:crypto.randomUUID(),party:b.party,workItem:b.workItem,kind:b.kind,agreed:b.agreed,notes:b.notes,createdAt:now,updatedAt:now};await db.insert(contractorAgreements).values(value);return Response.json({...value,version:0},{headers});
 }catch{return Response.json({error:'تعذر حفظ البيانات. حاول مرة أخرى.'},{status:500,headers})}
}

export async function DELETE(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403});const denied=await requireAdmin(request);if(denied)return denied;
 try{const p=z.object({section:z.enum(['budget','agreement']),id:z.string().min(1).max(100),version:z.number().int().nonnegative(),confirm:z.literal(true)}).safeParse(await request.json());if(!p.success)return Response.json({error:'أكد الحذف وحدّث البيانات.'},{status:400,headers});
 const {section,id,version}=p.data,db=getDb();const [old]=section==='budget'?await db.select().from(workBudgets).where(eq(workBudgets.workItem,id)):await db.select().from(contractorAgreements).where(eq(contractorAgreements.id,id));
 if(!old)return Response.json({error:'السجل غير موجود.'},{status:404,headers});if(old.version!==version)return Response.json({error:'السجل اتغيّر. حدّث البيانات قبل الحذف.'},{status:409,headers});
 if(section==='agreement'&&(await db.select({id:entries.id}).from(entries).where(eq(entries.agreementId,id)).limit(1)).length)return Response.json({error:'الاتفاق مرتبط بعمليات مالية. احتفظ به أو افصل الربط من العمليات صراحة قبل حذفه.'},{status:409,headers});
 const actor=(await projectIdentity(request))!,now=new Date().toISOString();
 const results=await db.batch([section==='budget'?db.delete(workBudgets).where(and(eq(workBudgets.workItem,id),eq(workBudgets.version,version))).returning():db.delete(contractorAgreements).where(and(eq(contractorAgreements.id,id),eq(contractorAgreements.version,version))).returning(),db.insert(auditEvents).values({id:crypto.randomUUID(),entryId:section+':'+id,action:section==='budget'?'budget_delete':'agreement_delete',occurredAt:now,actorName:actor.name,actorId:actor.id})]);
 return results[0].length?Response.json({ok:true},{headers}):Response.json({error:'حدّث البيانات قبل الحذف.'},{status:409,headers});
 }catch{return Response.json({error:'تعذر الحذف. قد يكون السجل مرتبطًا بعملية مالية.'},{status:409,headers})}
}
