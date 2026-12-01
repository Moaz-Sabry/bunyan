import {projectIdentity} from '../../../../lib/project-role';
import {trackAccountDevice,attachDeviceCookie} from '../../../../lib/account-devices';
import {z} from 'zod';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie'};
export async function POST(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin)return Response.json({error:'الطلب غير مسموح.'},{status:403,headers});
 try{
  const identity=await projectIdentity(request);if(!identity)return Response.json({error:'سجّل الدخول أولًا.'},{status:401,headers});
  let body:unknown;try{body=await request.json()}catch{return Response.json({error:'راجع بيانات الجهاز.'},{status:400,headers})}
  const parsed=z.object({permission:z.enum(['granted','denied','default','unsupported','unknown'])}).strict().safeParse(body);
  if(!parsed.success)return Response.json({error:'راجع بيانات الجهاز.'},{status:400,headers});
  const device=await trackAccountDevice(request,identity,{permission:parsed.data.permission});
  return attachDeviceCookie(Response.json({ok:true},{headers}),device);
 }catch{return Response.json({error:'تعذر تحديث حالة الجهاز.'},{status:503,headers})}
}
