import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(specifier,context,next){if(specifier==='next/server')return next('next/server.js',context);try{return next(specifier,context)}catch(error){if(error.code==='ERR_MODULE_NOT_FOUND'&&specifier.startsWith('.')&&!/\.[a-z]+$/i.test(specifier))return next(specifier+'.ts',context);throw error}}});
const {NextRequest}=await import('next/server.js');
const {proxy}=await import('../proxy.ts');
const {browserDeviceContext}=await import('../lib/browser-device-cookie.ts');
const {cookieValue}=await import('../lib/auth-crypto.ts');
const origin='https://bunyan-pi-gilt.vercel.app',token='a'.repeat(64);
for(const path of ['/','/client']){
 const response=proxy(new NextRequest(origin+path,{headers:{'sec-fetch-site':'cross-site'}}));
 assert.equal(response.headers.get('set-cookie'),null,'A cross-site page arrival must not overwrite an existing cookie withheld by the browser');
}
const api=proxy(new NextRequest(origin+'/api/project/access'));
const cookie=api.headers.get('set-cookie');assert.ok(cookie?.includes('HttpOnly')&&cookie.includes('Secure')&&cookie.includes('SameSite=Lax')&&cookie.includes('Max-Age=31536000'));
const issued=/bunyan_device=([a-f0-9]{64})/.exec(cookie)?.[1];assert.ok(issued);
assert.equal(api.headers.get('x-middleware-request-cookie'),'bunyan_device='+issued,'The API sees the exact browser identifier that is persisted');
const known=proxy(new NextRequest(origin+'/api/project/access',{headers:{cookie:'bunyan_device='+token}}));assert.equal(known.headers.get('set-cookie'),null,'Middleware never rotates an existing identifier');
const context=browserDeviceContext(new Request(origin+'/api/project/access',{headers:{cookie:'bunyan_device='+token}}));
assert.equal(context.token,token);assert.ok(context.cookie.startsWith('bunyan_device='+token+';'),'Refresh preserves the approved identifier');assert.ok(context.cookie.includes('SameSite=Lax'),'Old Strict device cookies upgrade without changing identity');
assert.ok(cookieValue('b'.repeat(64),new Request(origin)).includes('SameSite=Strict'),'The login session remains Strict');
console.log('PASS: external arrival, stable approved identifier, persistent renewal and strict login-cookie protections.');
