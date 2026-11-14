export type AccessMetadata={method:string,device:string,browser:string,os:string,model:string,userAgent:string};
export function accessMetadata(request:Request,method='كلمة مرور الحساب'):AccessMetadata{
 const ua=(request.headers.get('user-agent')||'').slice(0,600),model=(request.headers.get('sec-ch-ua-model')||'').replaceAll('"','').trim().slice(0,100);
 const browser=/Edg\//.test(ua)?'Edge':/OPR\//.test(ua)?'Opera':/Chrome|CriOS/.test(ua)?'Chrome':/Firefox|FxiOS/.test(ua)?'Firefox':/Safari/.test(ua)?'Safari':ua?'متصفح آخر':'غير متاح';
 const os=/Android/.test(ua)?'Android':/iPhone|iPad/.test(ua)?'iOS / iPadOS':/Windows/.test(ua)?'Windows':/Macintosh|Mac OS/.test(ua)?'macOS':/Linux/.test(ua)?'Linux':'غير متاح';
 const device=/iPad|Tablet/.test(ua)?'جهاز لوحي':/Mobile|iPhone|Android/.test(ua)?'هاتف':ua?'كمبيوتر':'غير متاح';
 return {method,device,browser,os,model:model||'غير متاح',userAgent:ua};
}
