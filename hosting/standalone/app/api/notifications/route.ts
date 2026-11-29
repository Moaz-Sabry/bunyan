import {getDb} from '../../../db';
import {projectNotifications,pushSubscriptions,entries,notificationStates} from '../../../db/schema';
import {projectIdentity} from '../../../lib/project-role';
import {notificationView,pushConfigured} from '../../../lib/project-notifications';
import {digest} from '../../../lib/auth-crypto';
import {eq,desc,getTableColumns,and,sql,inArray} from 'drizzle-orm';
import {z} from 'zod';
const headers={'Cache-Control':'no-store'};
export async function GET(request:Request){try{
 const identity=await projectIdentity(request);if(!identity)return Response.json({error:'سجّل الدخول أولًا.'},{status:401,headers});
 const db=getDb(),url=new URL(request.url),id=url.searchParams.get('id'),archive=url.searchParams.get('archived')==='1';if(id&&id.length>150)return Response.json({error:'راجع التنبيه.'},{status:400,headers});
 const rows=await db.select({...getTableColumns(projectNotifications),method:entries.method,readVersion:notificationStates.readVersion,dismissedVersion:notificationStates.dismissedVersion}).from(projectNotifications).leftJoin(entries,eq(projectNotifications.entryId,entries.id)).leftJoin(notificationStates,and(eq(notificationStates.notificationId,projectNotifications.id),eq(notificationStates.userId,identity.id))).where(id?eq(projectNotifications.id,id):eq(projectNotifications.deleted,false)).orderBy(desc(projectNotifications.updatedAt)).limit(id?1:500);
 const all=rows.map(item=>({...notificationView(item),read:item.type==='low_balance'?(item.readVersion||0)>=item.version:(item.readVersion||0)>0,dismissed:item.type==='low_balance'?(item.dismissedVersion||0)>=item.version:(item.dismissedVersion||0)>0}));
 const items=id?all:all.filter(item=>item.dismissed===archive).slice(0,50);
 const subscriptions=await db.select({id:pushSubscriptions.id}).from(pushSubscriptions).where(eq(pushSubscriptions.userId,identity.id));
 return Response.json({items,available:pushConfigured(),publicKey:process.env.VAPID_PUBLIC_KEY||'',subscribed:subscriptions.length>0},{headers});
 }catch{return Response.json({error:'تعذر تحميل التنبيهات. حاول مرة أخرى.'},{status:503,headers})}}
export async function PATCH(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return Response.json({error:'الطلب غير مسموح.'},{status:403,headers});
 try{const identity=await projectIdentity(request);if(!identity)return Response.json({error:'سجّل الدخول أولًا.'},{status:401,headers});
 const parsed=z.object({action:z.enum(['read','read-all','dismiss','dismiss-all','dismiss-many','restore','restore-all']),id:z.string().min(1).max(150).optional(),ids:z.array(z.string().min(1).max(150)).min(1).max(50).optional()}).strict().refine(v=>v.action==='dismiss-many'?!!v.ids&&!v.id:v.action.endsWith('-all')?!v.id&&!v.ids:!!v.id&&!v.ids).safeParse(await request.json());if(!parsed.success)return Response.json({error:'راجع التنبيه المطلوب.'},{status:400,headers});
 const {action,id,ids}=parsed.data,db=getDb(),rows=await db.select({id:projectNotifications.id,version:projectNotifications.version}).from(projectNotifications).where(and(eq(projectNotifications.deleted,false),id?eq(projectNotifications.id,id):ids?inArray(projectNotifications.id,ids):undefined));
 if(id&&!rows.length)return Response.json({error:'التنبيه غير موجود.'},{status:404,headers});
 if(rows.length){const restoring=action.startsWith('restore'),dismissing=action.startsWith('dismiss');const values=await Promise.all(rows.map(async row=>({id:await digest(identity.id+'\n'+row.id),userId:identity.id,notificationId:row.id,readVersion:restoring?0:row.version,dismissedVersion:dismissing?row.version:0})));
 for(let i=0;i<values.length;i+=20)await db.insert(notificationStates).values(values.slice(i,i+20)).onConflictDoUpdate({target:notificationStates.id,set:restoring?{dismissedVersion:0}:dismissing?{readVersion:sql`excluded.read_version`,dismissedVersion:sql`excluded.dismissed_version`}:{readVersion:sql`excluded.read_version`}});
 }
 return Response.json({ok:true},{headers});
 }catch{return Response.json({error:'تعذر تحديث التنبيهات. حاول مرة أخرى.'},{status:503,headers})}}
