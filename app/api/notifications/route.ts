import {getDb} from '../../../db';
import {projectNotifications,pushSubscriptions} from '../../../db/schema';
import {projectIdentity} from '../../../lib/project-role';
import {notificationView,pushConfigured} from '../../../lib/project-notifications';
import {eq,desc} from 'drizzle-orm';
const headers={'Cache-Control':'no-store'};
export async function GET(request:Request){try{const identity=await projectIdentity(request);if(!identity)return Response.json({error:'سجّل الدخول أولًا.'},{status:401,headers});const db=getDb(),id=new URL(request.url).searchParams.get('id');if(id&&id.length>150)return Response.json({error:'راجع التنبيه.'},{status:400,headers});const items=await db.select().from(projectNotifications).where(id?eq(projectNotifications.id,id):eq(projectNotifications.deleted,false)).orderBy(desc(projectNotifications.updatedAt)).limit(id?1:50);const subscriptions=await db.select({id:pushSubscriptions.id}).from(pushSubscriptions).where(eq(pushSubscriptions.userId,identity.id));return Response.json({items:items.map(notificationView),available:pushConfigured(),publicKey:process.env.VAPID_PUBLIC_KEY||'',subscribed:subscriptions.length>0},{headers})}catch{return Response.json({error:'تعذر تحميل التنبيهات. حاول مرة أخرى.'},{status:503,headers})}}
