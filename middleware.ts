import {NextResponse,type NextRequest} from 'next/server';
import {browserDeviceCookieName,readBrowserDeviceToken,newBrowserDeviceToken,browserDeviceCookieValue} from './lib/browser-device-cookie';
export function middleware(request:NextRequest){
 if(request.nextUrl.hostname==='bunyan.moaz2020505.chatgpt.site'){
  const target=new URL(request.nextUrl.pathname+request.nextUrl.search,'https://bunyan-pi-gilt.vercel.app'),response=NextResponse.redirect(target,308);response.headers.set('Cache-Control','no-store');return response;
 }
 const path=request.nextUrl.pathname;if(!(path==='/'||path==='/client'||path.startsWith('/api/'))||readBrowserDeviceToken(request))return NextResponse.next();
 const token=newBrowserDeviceToken(),headers=new Headers(request.headers);
 const cookies=(headers.get('cookie')||'').split(';').map(v=>v.trim()).filter(v=>v&&!v.startsWith(browserDeviceCookieName+'='));cookies.push(browserDeviceCookieName+'='+token);headers.set('cookie',cookies.join('; '));
 const response=NextResponse.next({request:{headers}});response.headers.append('Set-Cookie',browserDeviceCookieValue(token,request));return response;
}
export const config={matcher:'/:path*'};
