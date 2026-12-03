import {NextResponse,type NextRequest} from 'next/server';
import {browserDeviceCookieName,readBrowserDeviceToken,newBrowserDeviceToken,browserDeviceCookieValue} from './lib/browser-device-cookie';
function nextWithHints(){const response=NextResponse.next();response.headers.set('Accept-CH','Sec-CH-UA-Model');return response;}
export function middleware(request:NextRequest){
 if(request.nextUrl.hostname==='bunyan.moaz2020505.chatgpt.site'){
  const target=new URL(request.nextUrl.pathname+request.nextUrl.search,'https://bunyan-pi-gilt.vercel.app'),response=NextResponse.redirect(target,308);response.headers.set('Cache-Control','no-store');return response;
 }
 const path=request.nextUrl.pathname;if(!path.startsWith('/api/')||readBrowserDeviceToken(request))return nextWithHints();
 const token=newBrowserDeviceToken(),headers=new Headers(request.headers);
 const cookies=(headers.get('cookie')||'').split(';').map(v=>v.trim()).filter(v=>v&&!v.startsWith(browserDeviceCookieName+'='));cookies.push(browserDeviceCookieName+'='+token);headers.set('cookie',cookies.join('; '));
 const response=NextResponse.next({request:{headers}});response.headers.set('Accept-CH','Sec-CH-UA-Model');response.headers.append('Set-Cookie',browserDeviceCookieValue(token,request));return response;
}
export const config={matcher:'/:path*'};
