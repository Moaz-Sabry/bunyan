import {env} from 'cloudflare:workers';
import {getDb} from '../../../../db';
import * as schema from '../../../../db/schema';
import {requireAdmin} from '../../../../lib/project-lock';
const tables={entries:schema.entries,customItems:schema.customItems,attachments:schema.attachments,auditEvents:schema.auditEvents,entryReferences:schema.entryReferences,workBudgets:schema.workBudgets,contractorAgreements:schema.contractorAgreements,entryComments:schema.entryComments,projectUsers:schema.projectUsers,legacyOwnerAccess:schema.legacyOwnerAccess,namedAdminPassword:schema.namedAdminPassword,projectLock:schema.projectLock,catalogItems:schema.catalogItems};
export async function GET(request:Request){
 const denied=await requireAdmin(request);if(denied)return denied;
 try{const db=getDb(),names=Object.keys(tables);const rows=await db.batch(names.map(name=>db.select().from(tables[name as keyof typeof tables])) as any);const vars=env as unknown as Record<string,string|undefined>;const credentials=Object.fromEntries(['PROJECT_ADMIN_USERNAME','PROJECT_ADMIN_LOGIN_SALT','PROJECT_ADMIN_LOGIN_HASH','PROJECT_VIEWER_USERNAME','PROJECT_VIEWER_PASSWORD_SALT','PROJECT_VIEWER_PASSWORD_HASH'].filter(k=>vars[k]).map(k=>[k,vars[k]]));
 const payload={format:'bunyan-full-migration',version:1,createdAt:new Date().toISOString(),amountUnit:'piastres',tables:Object.fromEntries(names.map((name,i)=>[name,rows[i]])),credentials};
 return Response.json(payload,{headers:{'Cache-Control':'private, no-store','Content-Disposition':'attachment; filename="bunyan-full-migration.json"','X-Content-Type-Options':'nosniff'}});
 }catch{return Response.json({error:'تعذر تجهيز ملف النقل. لم تتغير البيانات.'},{status:500,headers:{'Cache-Control':'no-store'}})}
}
