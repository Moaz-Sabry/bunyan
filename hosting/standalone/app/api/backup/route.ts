import {eq} from 'drizzle-orm';
import {getDb} from '../../../db';
import {entries,customItems,attachments,auditEvents,entryReferences,workBudgets,contractorAgreements,entryComments,catalogItems,attachmentObjects} from '../../../db/schema';
import {requireAdmin} from '../../../lib/project-lock';
import {zipStream,type ZipSource} from '../../../lib/backup-zip';
const text=new TextEncoder();
export async function GET(request:Request){
 const denied=await requireAdmin(request);if(denied)return denied;
 try{
 const db=getDb();const [storedRows,items,storedFiles,events,references,budgets,agreements,comments,catalog]=await db.batch([db.select().from(entries),db.select().from(customItems),db.select().from(attachments),db.select().from(auditEvents),db.select().from(entryReferences),db.select().from(workBudgets),db.select().from(contractorAgreements),db.select().from(entryComments),db.select().from(catalogItems)]);
 const rows=storedRows,files=storedFiles;
 const createdAt=new Date().toISOString(),manifest={format:'bunyan-backup',version:4,project:'أعمال برج العاصمة',createdAt,currency:'EGP',amountUnit:'piastres',counts:{entries:rows.length,customItems:items.length,attachments:files.length,auditEvents:events.length,workBudgets:budgets.length,contractorAgreements:agreements.length,entryComments:comments.length},catalogItems:catalog,workBudgets:budgets,contractorAgreements:agreements,entryComments:comments,auditEvents:events,entryReferences:references,entries:rows,customItems:items,attachments:files.map(({objectKey,...file})=>({...file,path:'attachments/'+file.id+'.'+(file.mime==='image/png'?'png':file.mime==='image/webp'?'webp':'jpg')}))};
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 if(new URL(request.url).searchParams.get('format')==='json')return Response.json(manifest,{headers});

 if(files.length+3>65535||files.reduce((n,f)=>n+f.size,0)>3_500_000_000)return Response.json({error:'حجم النسخة كبير جدًا. تواصل مع إدارة المشروع لتصديرها على أجزاء.'},{status:413,headers});
 const esc=(v:string)=>'"'+(/^[=+@\-\t\r]/.test(v)?"'":'')+v.replaceAll('"','""')+'"';
 const csv='\uFEFF'+[['الرقم المرجعي','التاريخ','الوقت (القاهرة)','النوع','البيان','البند','الجهة','المبلغ بالجنيه','وسيلة الدفع','رقم المستند','معرّف العملية','الدفعة المرتبطة','توزيع الدفعات'],...rows.map(e=>[e.reference||'BN-'+e.id,e.date,e.time||'',e.type,e.description,e.category,e.party,(e.amount/100).toFixed(2),e.method,e.ref,e.id,e.paymentId||'',JSON.stringify(e.paymentAllocations)])].map(r=>r.map(esc).join(',')).join('\r\n');
 const readme='بُنيان | أعمال برج العاصمة\nنسخة احتياطية بتاريخ '+createdAt+'\n\nbackup.json: جميع العمليات والبنود والمستندات وسجل المراجعة والأرقام المرجعية وميزانيات البنود واتفاقات المقاولين والاستفسارات والردود.\naccounts.csv: كشف الحسابات للفتح في Excel.\nتشمل النسخة المستندات الأصلية المرتبطة.\n\nالمبالغ داخل JSON بالقروش (كل 100 قرش = جنيه واحد)، وداخل CSV بالجنيه.\nالنسخة لا تحتوي كلمات مرور أو جلسات دخول.\nهذه نسخة بيانات، وكود الموقع محفوظ في حزمة مستقلة.\nللاستعادة، استخدم backup.json وكود الموقع، ثم افحص الإجماليات والروابط على نسخة تجريبية قبل اعتمادها.\nاحتفظ بالملف على جهازك ونسخة أخرى في مكان مستقل.\nتنزيل ملف جديد لا يحدّث النسخ السابقة تلقائيًا.\nصُنع بواسطة معاذ صبري\n';
 const sources:ZipSource[]=[{name:'backup.json',bytes:text.encode(JSON.stringify(manifest,null,2))},{name:'accounts.csv',bytes:text.encode(csv)},{name:'README.txt',bytes:text.encode(readme)},...files.map((file,index)=>({name:manifest.attachments[index].path,open:async()=>{const [object]=await db.select().from(attachmentObjects).where(eq(attachmentObjects.objectKey,file.objectKey));if(!object||object.size!==file.size)throw Error('A document changed during export. Retry the backup.');return new ReadableStream<Uint8Array>({start(controller){controller.enqueue(new Uint8Array(Buffer.from(object.dataBase64,'base64')));controller.close()}})}}))];
 return new Response(zipStream(sources),{headers:{...headers,'Content-Type':'application/zip','Content-Disposition':'attachment; filename="bunyan-backup-'+createdAt.replace(/[:.]/g,'-')+'.zip"'}});
 }catch{return Response.json({error:'تعذر إنشاء النسخة الاحتياطية. حاول مرة أخرى.'},{status:500,headers:{'Cache-Control':'no-store'}})}
}
