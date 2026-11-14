import assert from 'node:assert/strict';import {forward} from '../hosting/vercel/api/gateway.mjs';
let seen;const fake=async(url,options)=>{seen={url:String(url),options};return new Response('ok',{headers:{'set-cookie':'bunyan_project_session=test; Path=/; HttpOnly; Secure','content-type':'application/json'}})};
const base='https://bunyan-pi-gilt.vercel.app';
assert.equal((await forward(new Request(base+'/api/gateway?__bunyan_path=api/entries',{method:'POST',headers:{origin:'https://evil.test'}}),fake)).status,403);
const result=await forward(new Request(base+'/api/gateway?__bunyan_path=api/project/access',{method:'POST',headers:{origin:base,'content-type':'application/json',cookie:'secret=bad; bunyan_project_session=test','oai-authenticated-user-email':'fake@admin.test'},body:'{"action":"login"}'}),fake);
assert.equal(result.status,200);assert.equal(seen.url,'https://bunyan.moaz2020505.chatgpt.site/api/project/access');assert.equal(seen.options.headers.get('origin'),'https://bunyan.moaz2020505.chatgpt.site');assert.equal(seen.options.headers.get('cookie'),'bunyan_project_session=test');assert.equal(seen.options.headers.has('oai-authenticated-user-email'),false);assert.ok(result.headers.get('set-cookie').includes('HttpOnly'));assert.equal(result.headers.get('cache-control'),'private, no-store');
await forward(new Request(base+'/api/gateway?__bunyan_path=_next/static/app.js&v=2'),fake);assert.ok(seen.url.endsWith('/_next/static/app.js?v=2'));
const live=await forward(new Request(base+'/api/gateway?__bunyan_path=api/project/access'));assert.equal(live.status,200);assert.equal((await live.json()).unlocked,false);
console.log('PASS: fixed upstream routing, CSRF protection, session cookies, stripped identity headers, query forwarding, and live login-status response.');
