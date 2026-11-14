import {getDb} from '../../../../db';
import {migrationControl} from '../../../../db/schema';
import {requireAdmin} from '../../../../lib/project-lock';
export async function POST(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return new Response(null,{status:403});
 const denied=await requireAdmin(request);if(denied)return denied;
 const body=await request.json();if(typeof body.frozen!=='boolean')return new Response(null,{status:400});
 await getDb().insert(migrationControl).values({id:1,frozen:body.frozen,updatedAt:new Date().toISOString()}).onConflictDoUpdate({target:migrationControl.id,set:{frozen:body.frozen,updatedAt:new Date().toISOString()}});
 return Response.json({frozen:body.frozen},{headers:{'Cache-Control':'no-store'}});
}
