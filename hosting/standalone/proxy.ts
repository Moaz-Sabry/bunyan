import {NextResponse,type NextRequest} from 'next/server';
import {browserDeviceCookieName,readBrowserDeviceToken,newBrowserDeviceToken,browserDeviceCookieValue} from './lib/browser-device-cookie';
export function proxy(request:NextRequest){
 if(!request.nextUrl.pathname.startsWith('/api/')||readBrowserDeviceToken(request))return NextResponse.next();
 const token=newBrowserDeviceToken(),headers=new Headers(request.headers);
 const cookies=(headers.get('cookie')||'').split(';').map(v=>v.trim()).filter(v=>v&&!v.startsWith(browserDeviceCookieName+'='));cookies.push(browserDeviceCookieName+'='+token);headers.set('cookie',cookies.join('; '));
 const response=NextResponse.next({request:{headers}});response.headers.append('Set-Cookie',browserDeviceCookieValue(token,request));return response;
}
export const config={matcher:['/','/client','/api/:path*']};
