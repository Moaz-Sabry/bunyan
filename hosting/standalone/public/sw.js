// No protected pages or financial records are cached by this worker.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',()=>{});
function safeNotificationUrl(value){try{const url=new URL(value,self.location.origin);if(url.origin===self.location.origin&&['/','/client'].includes(url.pathname))return url.href}catch{}return self.location.origin+'/client'}
self.addEventListener('push',event=>event.waitUntil((async()=>{
 let payload;try{payload=event.data?.json()}catch{return}if(!payload||typeof payload.id!=='string'||payload.id.length>150)return;
 let current=payload;const controller=new AbortController(),validationTimeout=setTimeout(()=>controller.abort(),2500);
 try{const response=await fetch('/api/notifications?id='+encodeURIComponent(payload.id),{credentials:'include',cache:'no-store',signal:controller.signal});if(response.status===401||response.status===403)return;if(response.ok){const data=await response.json();if(!data.items?.length)return;current={...payload,...data.items[0]}}}catch{}finally{clearTimeout(validationTimeout)}
 const tag='bunyan-'+current.id,existing=await self.registration.getNotifications({tag});
 if(current.deleted||current.read||current.dismissed){existing.forEach(notification=>notification.close())}else{
  const newer=existing.find(notification=>Number(notification.data?.version)>Number(current.version));if(!newer)await self.registration.showNotification(current.title,{body:current.body,dir:'rtl',lang:'ar-EG',icon:'/icons/icon-192-v4.png',badge:'/icons/icon-192-v4.png',tag,renotify:false,data:{id:current.id,entryId:current.entryId||'cash-low',version:current.version,url:safeNotificationUrl(payload.url)}});
 }
 const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});clients.forEach(client=>client.postMessage({type:'bunyan-notification-updated'}));
})()));
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil((async()=>{
 const url=safeNotificationUrl(event.notification.data?.url),clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
 const client=clients.find(item=>new URL(item.url).origin===self.location.origin);
 if(client){await client.focus();client.postMessage({type:'bunyan-open-notification',entryId:event.notification.data?.entryId||'cash-low'});return}
 await self.clients.openWindow(url);
})())});
