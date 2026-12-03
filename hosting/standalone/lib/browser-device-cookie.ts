export const browserDeviceCookieName='bunyan_device';
export function readBrowserDeviceToken(request:Request){const value=request.headers.get('cookie')?.split(';').map(v=>v.trim()).find(v=>v.startsWith(browserDeviceCookieName+'='))?.slice(browserDeviceCookieName.length+1)||'';return /^[a-f0-9]{64}$/.test(value)?value:''}
export function newBrowserDeviceToken(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')}
export function browserDeviceCookieValue(token:string,request:Request){return `${browserDeviceCookieName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000${new URL(request.url).protocol==='https:'?'; Secure':''}`}
type BrowserDevice={token:string,cookie?:string};
const contexts=new WeakMap<Request,BrowserDevice>();
/** Keeps direct route tests and access-status bootstrap on one token per request. */
export function browserDeviceContext(request:Request,mint=true):BrowserDevice|null{const cached=contexts.get(request);if(cached)return cached;const existing=readBrowserDeviceToken(request);if(!existing&&!mint)return null;const token=existing||newBrowserDeviceToken(),context={token,...(!existing?{cookie:browserDeviceCookieValue(token,request)}:{})};contexts.set(request,context);return context}
