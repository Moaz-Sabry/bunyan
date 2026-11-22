import {and,eq} from 'drizzle-orm';
import {getDb} from '../db';
import {auditEvents} from '../db/schema';
// Stamp only events created by this mutation, inside its database transaction.
export function stampEntryActor(db:ReturnType<typeof getDb>,entryId:string,occurredAt:string,actor:{id:string,name:string}){return db.update(auditEvents).set({actorId:actor.id}).where(and(eq(auditEvents.entryId,entryId),eq(auditEvents.occurredAt,occurredAt),eq(auditEvents.actorName,actor.name)))}
