import {stampEntryActor} from '../../../lib/audit-entry-actor';
import {getDb} from '../../../db';
import {customItems,catalogItems,entries,workBudgets,contractorAgreements,auditEvents,ledgerState} from '../../../db/schema';
import {workOf,categoryFor} from '../../../lib/categories';
import {requireUnlocked,requireAdmin} from '../../../lib/project-lock';
import {projectIdentity} from '../../../lib/project-role';
import {parseCategorySetting} from '../../../lib/category-settings';
import {expenseKey} from '../../../lib/duplicate-expense';
import {readCatalog,catalogKey} from '../../../lib/catalog';
import {POST as addCatalog} from '../catalog/route';
import {eq,sql,and} from 'drizzle-orm';
import {z} from 'zod';
const headers={'Cache-Control':'no-store'};
export async function GET(request:Request){try{
 const denied=await requireUnlocked(request);if(denied)return denied;
 const db=getDb(),[custom,saved]=await db.batch([db.select().from(customItems),db.select().from(catalogItems)]);
 const rows=new Map(custom.map(e=>[workOf(e.name),{id:e.id,name:workOf(e.name),deletedAt:null as string|null,kinds:undefined as string[]|undefined,recipientOptional:false}]));
 for(const e of saved)if(e.kind==='category')rows.set(e.name,{id:e.id,name:e.name,deletedAt:e.deletedAt,kinds:undefined,recipientOptional:false});
 for(const e of saved)if(e.kind==='category-config'&&!e.deletedAt){const name=e.id.slice('category-config:'.length),config=parseCategorySetting(e.name);if(config){const old=rows.get(name);rows.set(name,{id:old?.id||'category:'+name,name,deletedAt:old?.deletedAt||null,kinds:config.kinds,recipientOptional:config.recipientOptional===true})}}
 return Response.json([...rows.values()],{headers});
 }catch{return Response.json({error:'تعذر تحميل البنود'},{status:500,headers})}}
export async function POST(request:Request){try{const body=await request.json() as {name?:string};const result=await addCatalog(new Request(request.url,{method:'POST',headers:request.headers,body:JSON.stringify({kind:'category',name:body.name})}));if(!result.ok)return result;return Response.json({id:'category:'+body.name,name:body.name});}catch{return Response.json({error:'تعذر إضافة البند.'},{status:400})}}
const name=z.string().trim().min(2).max(100).refine(v=>!v.includes('—')&&!/[\n\r]/.test(v)&&v!=='تمويل المشروع');
const edit=z.object({previousName:name,name,kinds:z.array(z.string().trim().min(1).max(60).refine(v=>!v.includes('—')&&!/[\n\r]/.test(v))).min(1).max(12),recipientOptional:z.boolean().optional()});
export async function PATCH(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403});
 const denied=await requireAdmin(request);if(denied)return denied;
 try{
 const parsed=edit.safeParse(await request.json());if(!parsed.success)return Response.json({error:'راجع اسم البند والتقسيمات: من تقسيم واحد إلى ١٢، دون الرمز —.'},{status:400,headers});
 const previousName=workOf(parsed.data.previousName.replace(/\s+/g,' ')),newName=workOf(parsed.data.name.replace(/\s+/g,' ')),kinds=[...new Set(parsed.data.kinds.map(k=>k.replace(/\s+/g,' ')))],recipientOptional=parsed.data.recipientOptional===true;
 if(kinds.length!==parsed.data.kinds.length||kinds.includes('مصروف')&&kinds.length>1||newName==='رواتب'&&!(kinds.length===1&&kinds[0]==='مصروف'))return Response.json({error:'اختار مصروفًا واحدًا أو تقسيمات مستقلة بدون تكرار. الرواتب بند واحد.'},{status:400,headers});
 const db=getDb(),[revision]=await db.select().from(ledgerState).where(eq(ledgerState.id,1)),catalog=await readCatalog();
 if(!catalog.some(e=>e.kind==='category'&&e.name===previousName&&!e.deletedAt))return Response.json({error:'البند غير موجود. حدّث الصفحة.'},{status:404,headers});
 if(newName!==previousName&&catalog.some(e=>e.kind==='category'&&e.name===newName))return Response.json({error:'اسم البند موجود بالفعل. اختار اسمًا مختلفًا.'},{status:409,headers});
 const actor=(await projectIdentity(request))!,now=new Date().toISOString();
 const rows=newName===previousName?[]:(await db.select().from(entries)).filter(e=>['expense','due'].includes(e.type)&&workOf(e.category)===previousName);
 const rename=newName!==previousName;
 await db.batch([
 db.execute(sql`select pg_advisory_xact_lock(84210937)`),
 db.execute(sql`select revision from bunyan.ledger_state where id=1 for update`),
 db.execute(sql`select 1/(case when revision=${revision.revision} then 1 else 0 end) as guard from bunyan.ledger_state where id=1`),
 db.update(ledgerState).set({revision:sql`${ledgerState.revision}+1`}).where(eq(ledgerState.id,1)),
 ...(rename?[
 db.insert(catalogItems).values({id:catalogKey('category',newName),kind:'category',name:newName,createdAt:now,updatedAt:now}),
 db.insert(customItems).values({id:crypto.randomUUID(),name:newName}).onConflictDoNothing(),
 db.insert(catalogItems).values({id:catalogKey('category',previousName),kind:'category',name:previousName,deletedAt:now,createdAt:now,updatedAt:now}).onConflictDoUpdate({target:catalogItems.id,set:{deletedAt:now,updatedAt:now}}),
 ...rows.map(row=>{const suffix=row.category.split(' — ')[1]||'',category=categoryFor(newName,suffix);return db.update(entries).set({category,duplicateKey:expenseKey({...row,category}),updatedAt:now,updatedBy:actor.name,changeReason:'تعديل اسم البند: '+previousName+' ← '+newName,version:row.version+1}).where(and(eq(entries.id,row.id),eq(entries.version,row.version)))}),
 db.update(workBudgets).set({workItem:newName,updatedAt:now,updatedBy:actor.name,version:sql`${workBudgets.version}+1`}).where(eq(workBudgets.workItem,previousName)),
 db.update(contractorAgreements).set({workItem:newName,updatedAt:now,version:sql`${contractorAgreements.version}+1`}).where(eq(contractorAgreements.workItem,previousName)),
 db.update(catalogItems).set({deletedAt:now,updatedAt:now}).where(eq(catalogItems.id,'category-config:'+previousName))
 ]:[]),
 db.insert(catalogItems).values({id:'category-config:'+newName,kind:'category-config',name:JSON.stringify({kinds,recipientOptional}),createdAt:now,updatedAt:now}).onConflictDoUpdate({target:catalogItems.id,set:{name:JSON.stringify({kinds,recipientOptional}),deletedAt:null,updatedAt:now}}),
 ...rows.map(row=>stampEntryActor(db,row.id,now,actor)),
 db.insert(auditEvents).values({id:crypto.randomUUID(),entryId:catalogKey('category',newName),action:'category_edit',occurredAt:now,actorName:actor.name,actorId:actor.id,reason:'تعديل اسم وتقسيم البند',beforeJson:JSON.stringify({name:previousName}),afterJson:JSON.stringify({name:newName,kinds})})
 ]);
 return Response.json({ok:true,name:newName,kinds,recipientOptional},{headers});
 }catch{return Response.json({error:'تعذر الحفظ أو تغيّرت البيانات أثناء التعديل. حدّث الصفحة وحاول مرة أخرى.'},{status:409,headers})}
}

