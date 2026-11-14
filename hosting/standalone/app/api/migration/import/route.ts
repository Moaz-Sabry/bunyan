import {timingSafeEqual} from 'node:crypto';
import {importTransfer} from '../../../../lib/migration-import';
export const runtime='nodejs';
export const maxDuration=60;
export async function POST(request:Request){
 const expected=process.env.BUNYAN_MIGRATION_TOKEN;
 const actual=request.headers.get('authorization')?.replace(/^Bearer /,'');
 if(!expected||!actual||Buffer.byteLength(actual)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(actual),Buffer.from(expected)))return new Response(null,{status:404});
 if(Number(request.headers.get('content-length')||0)>4000000)return new Response(null,{status:413});
 try{const body=await request.text();if(Buffer.byteLength(body)>4000000)return new Response(null,{status:413});const summary=await importTransfer(JSON.parse(body));return Response.json({ok:true,summary},{headers:{'Cache-Control':'no-store'}})}catch{return Response.json({error:'Migration rejected. Review source and destination before retrying.'},{status:409,headers:{'Cache-Control':'no-store'}})}
}
