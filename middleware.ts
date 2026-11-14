import {NextResponse,type NextRequest} from 'next/server';
export function middleware(request:NextRequest){
 if(request.nextUrl.hostname!=='bunyan.moaz2020505.chatgpt.site')return NextResponse.next();
 const target=new URL(request.nextUrl.pathname+request.nextUrl.search,'https://bunyan-pi-gilt.vercel.app');
 const response=NextResponse.redirect(target,308);
 response.headers.set('Cache-Control','no-store');
 return response;
}
export const config={matcher:'/:path*'};
