import {sendProjectNotifications} from '../../../lib/project-notifications';
import {stampEntryActor} from '../../../lib/audit-entry-actor';
import {env} from '../../../lib/runtime-env';
import {requireUnlocked,requireAdmin,requireEntryPermission} from '../../../lib/project-lock';
import {categories,workOf,kindOf,costKinds,categoryFor,isRecipientOptionalExpense} from '../../../lib/categories';
import {savedCategoryKinds,savedCategoryRecipientOptional} from '../../../lib/category-settings';
import {getDb} from '../../../db';
import {entries,customItems,attachments,entryReferences,contractorAgreements,catalogItems,ledgerState} from '../../../db/schema';
import {validOperationTime,cairoTime,HISTORICAL_PAID_METHOD,NON_CASH_PAID_METHOD,paymentExpenses,paymentSettlements} from '../../../lib/accounts';
import {catalogKey} from '../../../lib/catalog';
import {visibleEntry} from '../../../lib/entry-presentation';
import {projectIdentity} from '../../../lib/project-role';
import {expenseKey,similarExpenses,normalizeParty} from '../../../lib/duplicate-expense';
import {z} from 'zod';
import {eq,and,isNull,sql,asc,gt,gte,lte} from 'drizzle-orm';
import {validDate,nearbyDates} from '../../../lib/input-validation';
const noStore={'Cache-Control':'no-store'};
export async function GET(request:Request){try{
 const denied=await requireUnlocked(request);if(denied)return denied;
 const url=new URL(request.url),size=Number(url.searchParams.get('limit')||200),cursor=url.searchParams.get('cursor')||'';
 if(!Number.isInteger(size)||size<1||size>500||cursor.length>100)return Response.json({error:'راجع إعدادات الصفحة.'},{status:400,headers:noStore});
 const db=getDb();if(!cursor&&request.headers.get('if-none-match')){const [current]=await db.select().from(ledgerState).where(eq(ledgerState.id,1));const tag=JSON.stringify('entries:'+size+':'+current.revision);if(request.headers.get('if-none-match')===tag)return new Response(null,{status:304,headers:{...noStore,ETag:tag,'X-Ledger-Version':String(current.revision)}})}const [before,rows,after]=await db.batch([db.select().from(ledgerState).where(eq(ledgerState.id,1)),db.select().from(entries).where(and(isNull(entries.deletedAt),...(cursor?[gt(entries.id,cursor)]:[]))).orderBy(asc(entries.id)).limit(size+1),db.select().from(ledgerState).where(eq(ledgerState.id,1))]);
 if(before[0].revision!==after[0].revision)return Response.json({error:'الحسابات اتغيرت أثناء التحميل. أعد المحاولة.'},{status:409,headers:noStore});
 const page=rows.slice(0,size);return Response.json(page.map(e=>visibleEntry({...e,attachments:[]})),{headers:{...noStore,ETag:JSON.stringify('entries:'+size+':'+after[0].revision),'X-Ledger-Version':String(after[0].revision),...(rows.length>size?{'X-Next-Cursor':page[page.length-1].id}:{})}});
 }catch{return Response.json({error:'تعذر تحميل الحسابات. حاول مرة أخرى.'},{status:500,headers:noStore})}}
async function duplicateCandidates(entry:typeof input._type){
 if(entry.type!=='expense')return [];
 const range=nearbyDates(entry.date);
 const candidates=await getDb().select().from(entries).where(and(isNull(entries.deletedAt),eq(entries.type,'expense'),eq(entries.amount,entry.amount),eq(entries.category,entry.category),gte(entries.date,range.before),lte(entries.date,range.after),sql`bunyan.normalize_party(${entries.party})=${normalizeParty(entry.party)}`)).limit(11);
 return similarExpenses(candidates,{...entry,id:entry.id||''});
}
const input=z.object({id:z.string().max(100).optional(),type:z.enum(['income','expense','due','opening','settlement']),date:z.string().refine(validDate,'اختار تاريخًا حقيقيًا.'),time:z.string().refine(validOperationTime).nullable().optional(),amount:z.number().int().positive().max(100000000000),category:z.string().max(500),party:z.string().trim().max(500),description:z.string().trim().min(1).max(500),method:z.string().max(500),ref:z.string().max(500),agreementId:z.string().max(100).nullable().optional(),paymentId:z.string().max(100).nullable().optional(),paymentAllocations:z.array(z.object({paymentId:z.string().min(1).max(100),amount:z.number().int().positive().max(100000000000)})).max(50).optional(),version:z.number().int().nonnegative().optional(),changeReason:z.string().trim().max(500).optional(),allowDuplicate:z.boolean().optional(),duplicateIds:z.array(z.string().max(100)).max(10).optional()});
const conflict=()=>Response.json({error:'العملية اتغيّرت من جلسة أخرى. حدّث الصفحة قبل التعديل.'},{status:409,headers:noStore});
export async function POST(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403});
 let attempted:typeof input._type|undefined;
 try{const unlocked=await requireUnlocked(request);if(unlocked)return unlocked;const parsed=input.safeParse(await request.json());if(!parsed.success)return Response.json({error:'راجع بيانات العملية والمبلغ.'},{status:400});const b=parsed.data,db=getDb();attempted=b;const denied=await requireEntryPermission(request,b.id?'edit':'add');if(denied)return denied;const identity=(await projectIdentity(request))!;
 const [old]=b.id?await db.select().from(entries).where(eq(entries.id,b.id)):[];
 if(b.id&&!old)return Response.json({error:'العملية غير موجودة.'},{status:404});
 if(identity.role!=='admin'&&(b.type!=='expense'||(old&&old.type!=='expense')))return Response.json({error:'حسابك يسمح بإضافة وتعديل المصروفات فقط. الدفعات والتسويات متاحة لإدارة المشروع فقط.'},{status:403});
 if(!b.party.trim()&&!(b.type==='expense'&&(isRecipientOptionalExpense(b.category)||await savedCategoryRecipientOptional(b.category))))return Response.json({error:'اكتب اسم المستلم أو الجهة قبل الحفظ.'},{status:400});
 if(old?.deletedAt)return Response.json({error:'العملية غير موجودة. حدّث الصفحة.'},{status:409});
 if(old&&b.version!==old.version)return conflict();
 const [archivedParty]=await db.select().from(catalogItems).where(eq(catalogItems.id,catalogKey('party',b.party)));
 const [archivedCategory]=await db.select().from(catalogItems).where(eq(catalogItems.id,catalogKey('category',workOf(b.category))));
 if((archivedParty?.deletedAt&&old?.party!==b.party)||(archivedCategory?.deletedAt&&old?.category!==b.category))return Response.json({error:'الجهة أو البند محذوف من القوائم. اختر اسمًا آخر أو أعد إضافته من مكانه.'},{status:409});
 const custom=await db.select().from(customItems),item=workOf(b.category),known=[...categories.map(workOf),...custom.map(c=>workOf(c.name))].includes(item),choices=await savedCategoryKinds(item),valid=old?.category===b.category||known&&choices.some(k=>categoryFor(item,k)===b.category);
 if(['expense','due'].includes(b.type)&&!valid)return Response.json({error:'اختار بند الأعمال وأحد تقسيماته المحفوظة.'},{status:400});
 if(b.type==='settlement'){
  if(!b.paymentId)return Response.json({error:'اختار الدفعة التي سيُعاد منها المبلغ.'},{status:400});
  if(b.paymentAllocations?.length)return Response.json({error:'التسوية ترتبط بدفعة واحدة فقط.'},{status:400});
  const [payment]=await db.select().from(entries).where(eq(entries.id,b.paymentId));
  if(!payment||payment.deletedAt||!['income','opening'].includes(payment.type)||payment.id===b.id)return Response.json({error:'اختار دفعة واردة صحيحة للتسوية.'},{status:400});
  const active=(await db.select().from(entries)).filter(e=>!e.deletedAt&&e.id!==b.id);
  const used=paymentExpenses(active,payment.id).reduce((n,e)=>n+e.amount,0);
  const returned=paymentSettlements(active,payment.id).reduce((n,e)=>n+e.amount,0);
  if(b.amount>Math.max(0,payment.amount-used-returned))return Response.json({error:'مبلغ التسوية أكبر من الرصيد المتبقي في الدفعة.'},{status:409});
 }
 if(b.method===NON_CASH_PAID_METHOD&&(b.type!=='expense'||b.paymentId||b.paymentAllocations?.length))return Response.json({error:'المصروف بدون خصم من الرصيد يجب أن يكون مدفوعًا، ولا يرتبط بالدفعات الحالية.'},{status:400});
 if(b.method===HISTORICAL_PAID_METHOD){
  if(b.type!=='expense'||b.paymentId||b.paymentAllocations?.length)return Response.json({error:'المصروف القديم المدفوع لا يرتبط بالدفعات الحالية.'},{status:400});
  const opening=await db.select({date:entries.date}).from(entries).where(and(eq(entries.type,'opening'),isNull(entries.deletedAt)));
  const start=opening.map(e=>e.date).sort()[0];
  if(!start||b.date>=start)return Response.json({error:'المصروف القديم لازم يسبق تاريخ الرصيد الافتتاحي المسجل.'},{status:400});
 }
 const paymentAllocations=b.type==='expense'?(b.paymentAllocations?.length?b.paymentAllocations:b.paymentId?[{paymentId:b.paymentId,amount:b.amount}]:[]):[];
 if(new Set(paymentAllocations.map(a=>a.paymentId)).size!==paymentAllocations.length)return Response.json({error:'اختار كل دفعة مرة واحدة في توزيع المصروف.'},{status:400});
 if(paymentAllocations.length&&paymentAllocations.reduce((n,a)=>n+a.amount,0)!==b.amount)return Response.json({error:'مجموع توزيع الدفعات لازم يساوي إجمالي المصروف.'},{status:400});
 for(const allocation of paymentAllocations){const [p]=await db.select().from(entries).where(eq(entries.id,allocation.paymentId));if(!p||p.deletedAt||!['income','opening'].includes(p.type)||p.id===b.id)return Response.json({error:'اختار دفعات واردة صحيحة للصرف منها.'},{status:400})}
 const paymentId=paymentAllocations.length===1?paymentAllocations[0].paymentId:null;
 if(old&&!['income','opening'].includes(b.type)){const linked=await db.select({id:entries.id}).from(entries).where(and(isNull(entries.deletedAt),sql`(${entries.paymentId}=${old.id} OR EXISTS(SELECT 1 FROM jsonb_array_elements(${entries.paymentAllocations}) a WHERE (a.value->>'paymentId')=${old.id}))`)).limit(1);if(linked.length)return Response.json({error:'الدفعة مرتبطة بمصروفات. افصل المصروفات عنها قبل تغيير نوعها.'},{status:409})}
 let agreementId=['expense','due'].includes(b.type)?(b.agreementId||null):null;
 if(agreementId){const [a]=await db.select().from(contractorAgreements).where(eq(contractorAgreements.id,agreementId));if(!a||a.party!==b.party||a.workItem!==workOf(b.category)||a.kind!==kindOf(b.category)){if(old?.agreementId===agreementId)agreementId=null;else return Response.json({error:'بيانات المصروف لازم تطابق الجهة والبند والتصنيف في الاتفاق.'},{status:400})}}
 const currentDate=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'});
 const time=b.time!==undefined?b.time:old?(old.time||null):b.date===currentDate?cairoTime():null;
 const fields={agreementId:b.type==='settlement'?null:agreementId,type:b.type,date:b.date,time,amount:b.amount,category:b.type==='settlement'?'تسويات':b.category,party:b.party,description:b.description,method:b.type==='settlement'?'تسوية':b.method,ref:b.ref,paymentId:b.type==='settlement'?b.paymentId:paymentId,paymentAllocations:b.type==='settlement'?[]:paymentAllocations};
 const changed=old&&Object.entries(fields).some(([k,v])=>k==='paymentAllocations'?JSON.stringify(old.paymentAllocations)!==JSON.stringify(v):old[k as keyof typeof old]!==v);
 if(old&&!changed)return Response.json(old,{headers:noStore});
 const candidates=await duplicateCandidates(b);
 const confirmed=b.allowDuplicate&&candidates.every(e=>b.duplicateIds?.includes(e.id));
 if(candidates.length&&!confirmed)return Response.json({error:'يوجد مصروف مشابه مسجّل بالفعل. راجعه قبل الحفظ.',code:'SIMILAR_EXPENSE',duplicates:candidates.map(e=>visibleEntry({...e,attachments:[]}))},{status:409,headers:noStore});
 const now=new Date().toISOString(),actor=identity.name,review={reviewStatus:identity.role==='admin'?'reviewed':'pending',reviewedAt:identity.role==='admin'?now:null,reviewedBy:identity.role==='admin'?actor:null},duplicate={duplicateKey:expenseKey(b),duplicateOverride:confirmed?1:0};
 if(old){const [updated]=await db.batch([db.update(entries).set({...fields,...review,...duplicate,updatedAt:now,updatedBy:actor,changeReason:b.changeReason||'تعديل العملية',version:old.version+1}).where(and(eq(entries.id,old.id),eq(entries.version,old.version),isNull(entries.deletedAt))).returning(),stampEntryActor(db,old.id,now,identity)]);const v=updated[0];return v?Response.json(v,{headers:noStore}):conflict()}
 const id=b.id||crypto.randomUUID();
 const result=await db.batch([db.insert(entryReferences).values({entryId:id}),db.insert(entries).values({id,...fields,...review,...duplicate,createdBy:actor,createdById:identity.id,reference:sql`'BN-' || lpad((SELECT seq FROM bunyan.entry_references WHERE entry_id=${id})::text,6,'0')`,createdAt:now,updatedAt:now,updatedBy:actor,changeReason:'تسجيل العملية'}).returning()]);await sendProjectNotifications(id);return Response.json(result[1][0],{headers:noStore});
 }catch(error){
 if([error,(error as {cause?:unknown})?.cause,((error as {cause?:{cause?:unknown}})?.cause)?.cause].some(e=>String(e).includes('PAYMENT_BALANCE_EXCEEDED')))return Response.json({error:'رصيد إحدى الدفعات لم يعد يكفي. حدّث الحسابات وراجع التوزيع.'},{status:409,headers:noStore});
 if(attempted&&String(error).includes('DUPLICATE_EXPENSE')){const candidates=await duplicateCandidates(attempted);return Response.json({error:'أُضيف مصروف مشابه أثناء الحفظ. راجعه أولًا.',code:'SIMILAR_EXPENSE',duplicates:candidates.map(e=>visibleEntry({...e,attachments:[]}))},{status:409,headers:noStore})}
 return Response.json({error:'تعذر حفظ العملية.'},{status:500})}

}
export async function DELETE(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403});
 try{const denied=await requireAdmin(request);if(denied)return denied;const parsed=z.object({id:z.string().min(1),reason:z.string().trim().max(500).optional(),version:z.number().int().nonnegative().optional()}).safeParse(await request.json());if(!parsed.success)return Response.json({error:'راجع العملية المطلوب حذفها.'},{status:400});const {id,reason,version}=parsed.data,db=getDb();
 const [old]=await db.select().from(entries).where(eq(entries.id,id));if(!old)return Response.json({error:'العملية غير موجودة.'},{status:404});if(version!==undefined&&version!==old.version)return conflict();
 const linked=await db.select({id:entries.id}).from(entries).where(sql`(${entries.paymentId}=${id} OR EXISTS(SELECT 1 FROM jsonb_array_elements(${entries.paymentAllocations}) a WHERE (a.value->>'paymentId')=${id}))`).limit(1);if(linked.length)return Response.json({error:'لا يمكن حذف دفعة مرتبطة بمصروفات. افصل المصروفات عنها أولًا.'},{status:409});

 // Retain the original entry snapshot in the database audit trigger. No trash copy.
 const now=new Date().toISOString(),actor=(await projectIdentity(request))!;await db.batch([db.update(entries).set({updatedAt:now,updatedBy:actor.name,changeReason:reason||'حذف العملية من حساب الإدارة'}).where(and(eq(entries.id,id),eq(entries.version,old.version))),db.delete(entries).where(and(eq(entries.id,id),eq(entries.version,old.version))),stampEntryActor(db,id,now,actor)]);
 const [remaining]=await db.select({id:entries.id}).from(entries).where(eq(entries.id,id));if(remaining)return conflict();

 return Response.json({ok:true},{headers:noStore});
 }catch{return Response.json({error:'تعذر حذف العملية.'},{status:500})}
}

