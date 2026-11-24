import {getDb} from '../../../db';
import {auditEvents} from '../../../db/schema';
import {requireUnlocked} from '../../../lib/project-lock';
import {projectIdentity} from '../../../lib/project-role';
import {releaseNotice,releaseNoticeEventId} from '../../../lib/release-notice';
import {z} from 'zod';

const headers={'Cache-Control':'no-store'};
export async function POST(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return Response.json({error:'الطلب غير مسموح.'},{status:403,headers});
 try{
  const denied=await requireUnlocked(request);if(denied)return denied;
  const identity=await projectIdentity(request);if(!identity)return Response.json({error:'سجّل الدخول أولًا.'},{status:401,headers});
  let body;try{body=await request.json()}catch{return Response.json({error:'راجع بيانات النشرة.'},{status:400,headers})}
  const parsed=z.object({releaseId:z.literal(releaseNotice.id)}).strict().safeParse(body);
  if(!parsed.success)return Response.json({error:'النشرة غير متاحة.'},{status:400,headers});
  // The primary key is the atomic per-account/per-release claim. No browser storage
  // or financial records are involved, and parallel requests cannot claim twice.
  const claimed=await getDb().insert(auditEvents).values({
   id:releaseNoticeEventId(identity.id),entryId:'release:'+releaseNotice.id,
   action:'release_notice_view',actorId:identity.id,actorName:identity.name,
   occurredAt:new Date().toISOString(),reason:'عرض نشرة تحديث واجهة بُنيان',
   afterJson:JSON.stringify({releaseId:releaseNotice.id}),
  }).onConflictDoNothing({target:auditEvents.id}).returning({id:auditEvents.id});
  return Response.json({show:claimed.length===1,releaseId:releaseNotice.id},{headers});
 }catch{return Response.json({error:'تعذر تحميل النشرة الآن.'},{status:503,headers})}
}
