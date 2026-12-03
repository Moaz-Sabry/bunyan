import {NextResponse,type NextRequest} from 'next/server';
import {browserDeviceCookieName,readBrowserDeviceToken,newBrowserDeviceToken,browserDeviceCookieValue} from './lib/browser-device-cookie';
function nextWithHints(){const response=NextResponse.next();response.headers.set('Accept-CH','Sec-CH-UA-Model');return response;}
export function proxy(request:NextRequest){
 if(!request.nextUrl.pathname.startsWith('/api/')||readBrowserDeviceToken(request))return nextWithHints();
 const token=newBrowserDeviceToken(),headers=new Headers(request.headers);
 const cookies=(headers.get('cookie')||'').split(';').map(v=>v.trim()).filter(v=>v&&!v.startsWith(browserDeviceCookieName+'='));cookies.push(browserDeviceCookieName+'='+token);headers.set('cookie',cookies.join('; '));
 const response=NextResponse.next({request:{headers}});response.headers.set('Accept-CH','Sec-CH-UA-Model');response.headers.append('Set-Cookie',browserDeviceCookieValue(token,request));return response;
}
export const config={matcher:['/','/client','/api/:path*']};
