import {getDb} from '../../../db';
import {customItems,catalogItems} from '../../../db/schema';
import {workOf} from '../../../lib/categories';
import {requireUnlocked} from '../../../lib/project-lock';
import {POST as addCatalog} from '../catalog/route';
import {eq} from 'drizzle-orm';
export async function GET(request:Request){try{const denied=await requireUnlocked(request);if(denied)return denied;const [custom,saved]=await getDb().batch([getDb().select().from(customItems),getDb().select().from(catalogItems).where(eq(catalogItems.kind,'category'))]);const rows=new Map(custom.map(e=>[workOf(e.name),{id:e.id,name:workOf(e.name),deletedAt:null as string|null}]));for(const e of saved)rows.set(e.name,{id:e.id,name:e.name,deletedAt:e.deletedAt});return Response.json([...rows.values()],{headers:{'Cache-Control':'no-store'}})}catch{return Response.json({error:'تعذر تحميل البنود'},{status:500})}}
export async function POST(request:Request){try{const body=await request.json() as {name?:string};const result=await addCatalog(new Request(request.url,{method:'POST',headers:request.headers,body:JSON.stringify({kind:'category',name:body.name})}));if(!result.ok)return result;return Response.json({id:'category:'+body.name,name:body.name});}catch{return Response.json({error:'تعذر إضافة البند.'},{status:400})}}
