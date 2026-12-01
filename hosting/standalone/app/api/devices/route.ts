import {projectIdentity} from '../../../lib/project-role';
import {accountDeviceOverview} from '../../../lib/account-devices';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie'};
export async function GET(request:Request){
 try{
  const identity=await projectIdentity(request);
  if(!identity)return Response.json({error:'سجّل الدخول أولًا.'},{status:401,headers});
  if(identity.role!=='admin')return Response.json({error:'أجهزة الحساب متاحة للإدارة فقط.'},{status:403,headers});
  return Response.json(await accountDeviceOverview(),{headers});
 }catch{return Response.json({error:'تعذر تحميل أجهزة الحساب. حاول مرة أخرى.'},{status:503,headers})}
}
