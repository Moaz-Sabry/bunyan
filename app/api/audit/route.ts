import {getDb} from '../../../db';
import {auditEvents} from '../../../db/schema';
import {requireAdmin} from '../../../lib/project-lock';
import {desc,eq} from 'drizzle-orm';
export async function GET(request:Request){
 const denied=await requireAdmin(request);if(denied)return denied;
 const url=new URL(request.url),id=url.searchParams.get('entryId'),page=Math.max(0,Math.min(10000,Math.floor(Number(url.searchParams.get('page'))||0)));
 // No before/after snapshots leave this endpoint. The UI is an activity feed only.
 const rows=await getDb().select({id:auditEvents.id,entryId:auditEvents.entryId,action:auditEvents.action,occurredAt:auditEvents.occurredAt,actorName:auditEvents.actorName,actorId:auditEvents.actorId,metadataJson:auditEvents.metadataJson}).from(auditEvents).where(id?eq(auditEvents.entryId,id):undefined).orderBy(desc(auditEvents.occurredAt),desc(auditEvents.id)).limit(51).offset(page*50);
 return Response.json({items:rows.slice(0,50).map(({metadataJson,...e})=>({...e,access:metadataJson?JSON.parse(metadataJson):null})),hasMore:rows.length>50},{headers:{'Cache-Control':'no-store'}});
}
