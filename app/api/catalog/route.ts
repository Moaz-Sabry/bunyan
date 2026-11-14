import {getDb} from '../../../db';
import {catalogItems,customItems,auditEvents} from '../../../db/schema';
import {requireAdmin,requireUnlocked} from '../../../lib/project-lock';
import {projectIdentity} from '../../../lib/project-role';
import {catalogKey,readCatalog} from '../../../lib/catalog';
import {workOf} from '../../../lib/categories';
import {eq} from 'drizzle-orm';
import {z} from 'zod';
const headers={'Cache-Control':'no-store'};
export async function GET(request:Request){const denied=await requireUnlocked(request);if(denied)return denied;try{return Response.json({items:await readCatalog()},{headers})}catch{return Response.json({error:'تعذر تحميل البيانات.'},{status:500,headers})}}
export async function POST(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403});
 const denied=await requireAdmin(request);if(denied)return denied;
 try{const p=z.object({kind:z.enum(['party','category','material']),name:z.string().trim().min(2).max(100)}).safeParse(await request.json());if(!p.success)return Response.json({error:'اكتب اسمًا من حرفين إلى ١٠٠ حرف.'},{status:400,headers});
 const {kind}=p.data,name=(kind==='category'?workOf(p.data.name.replace(/\s+/g,' ')):p.data.name).replace(/\s+/g,' ');if(name.includes('—')||name==='تمويل المشروع')return Response.json({error:'اختار اسمًا آخر بدون الرمز —.'},{status:400,headers});
 const id=catalogKey(kind,name),db=getDb(),existing=(await readCatalog()).find(e=>e.id===id);if(existing&&!existing.deletedAt)return Response.json({error:'الاسم موجود بالفعل.'},{status:409,headers});
 const now=new Date().toISOString(),actor=(await projectIdentity(request))!;
 await db.batch([db.insert(catalogItems).values({id,kind,name,createdAt:now,updatedAt:now,deletedAt:null}).onConflictDoUpdate({target:catalogItems.id,set:{deletedAt:null,updatedAt:now}}),...(kind==='category'?[db.insert(customItems).values({id:crypto.randomUUID(),name}).onConflictDoNothing()]:[]),db.insert(auditEvents).values({id:crypto.randomUUID(),entryId:id,action:existing?'catalog_restore':'catalog_create',occurredAt:now,actorName:actor.name,actorId:actor.id,reason:name})]);
 return Response.json({ok:true},{headers});
 }catch{return Response.json({error:'تعذر إضافة الاسم.'},{status:500,headers})}
}
export async function DELETE(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403});const denied=await requireAdmin(request);if(denied)return denied;
 try{const p=z.object({id:z.string().min(1).max(600),confirm:z.literal(true)}).safeParse(await request.json());if(!p.success)return Response.json({error:'أكد الحذف أولًا.'},{status:400,headers});
 const item=(await readCatalog()).find(e=>e.id===p.data.id);if(!item||item.deletedAt)return Response.json({error:'الاسم غير موجود.'},{status:404,headers});
 const now=new Date().toISOString(),db=getDb(),actor=(await projectIdentity(request))!;
 // Archive the directory name only. Never cascade into entries or change balances.
 await db.batch([db.insert(catalogItems).values({id:item.id,kind:item.kind,name:item.name,deletedAt:now,createdAt:now,updatedAt:now}).onConflictDoUpdate({target:catalogItems.id,set:{deletedAt:now,updatedAt:now}}),db.insert(auditEvents).values({id:crypto.randomUUID(),entryId:item.id,action:'catalog_delete',occurredAt:now,actorName:actor.name,actorId:actor.id,reason:item.name})]);
 return Response.json({ok:true,retained:item.linked},{headers});
 }catch{return Response.json({error:'تعذر حذف الاسم.'},{status:500,headers})}
}
