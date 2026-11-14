const ORIGIN='https://bunyan.moaz2020505.chatgpt.site';
const SESSION='bunyan_project_session';
export async function forward(request,fetcher=fetch){
 const incoming=new URL(request.url),method=request.method.toUpperCase();
 if(!['GET','HEAD','POST','DELETE','PUT','PATCH','OPTIONS'].includes(method))return new Response(null,{status:405});
 if(!['GET','HEAD','OPTIONS'].includes(method)){
  const origin=request.headers.get('origin');
  if(!origin||origin!==incoming.origin)return new Response('Forbidden',{status:403});
 }
 const target=new URL(ORIGIN);target.pathname='/'+(incoming.searchParams.get('__bunyan_path')??incoming.pathname.replace(/^\/api\/gateway\/?/,'' )).replace(/^\/+/, '');
 for(const [key,value] of incoming.searchParams)if(key!=='__bunyan_path')target.searchParams.append(key,value);
 const headers=new Headers();
 for(const key of ['accept','accept-language','content-type','user-agent','sec-ch-ua','sec-ch-ua-mobile','sec-ch-ua-platform','sec-ch-ua-model','rsc','next-router-state-tree','next-router-prefetch','next-router-segment-prefetch','next-url','x-vinext-interception-context','x-vinext-mounted-slots','x-vinext-rsc-render-mode','if-none-match','if-modified-since','range']){const value=request.headers.get(key);if(value)headers.set(key,value)}
 const cookie=(request.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(SESSION+'='));if(cookie)headers.set('cookie',cookie);
 if(request.headers.has('origin'))headers.set('origin',ORIGIN);
 try{
  const response=await fetcher(target,{method,headers,redirect:'manual',...(!['GET','HEAD'].includes(method)?{body:await request.arrayBuffer()}:{}),signal:AbortSignal.timeout(25000)});
  const outgoing=new Headers();for(const [key,value] of response.headers)if(!['set-cookie','content-encoding','content-length','connection','transfer-encoding','server','cf-ray','alt-svc','access-control-allow-origin','access-control-allow-credentials'].includes(key))outgoing.set(key,value);
  for(const cookie of response.headers.getSetCookie())if(cookie.startsWith(SESSION+'='))outgoing.append('set-cookie',cookie);
  const location=response.headers.get('location');if(location){const to=new URL(location,target);if(to.origin===ORIGIN)outgoing.set('location',to.pathname+to.search+to.hash)}
  if(target.pathname.startsWith('/api/')||!target.pathname.startsWith('/_next/static/')){outgoing.set('cache-control','private, no-store');outgoing.set('vercel-cdn-cache-control','no-store')}
  return new Response(method==='HEAD'?null:response.body,{status:response.status,headers:outgoing});
 }catch{return new Response('Bunyan is temporarily unavailable. Please try again.',{status:502,headers:{'cache-control':'no-store'}})}
}
export default {fetch(request){return forward(request)}};

