import assert from 'node:assert/strict';
import {deviceNetwork} from '../lib/device-network.ts';
const saved=process.env.VERCEL;
const request=headers=>new Request('https://bunyan-pi-gilt.vercel.app/api/devices/current',{headers});
try{
 delete process.env.VERCEL;assert.deepEqual(deviceNetwork(request({'x-vercel-ip-country':'EG'})),{city:null,country:null,ip:null});
 process.env.VERCEL='1';
 assert.deepEqual(deviceNetwork(request({'x-vercel-ip-city':encodeURIComponent('القاهرة'),'x-vercel-ip-country':'EG','x-vercel-forwarded-for':'192.0.2.42, 10.0.0.1'})),{city:'القاهرة',country:'EG',ip:'192.0.2.42'});
 assert.equal(deviceNetwork(request({'x-vercel-forwarded-for':'2001:db8::1'})).ip,'2001:db8::1');
 assert.deepEqual(deviceNetwork(request({'x-vercel-ip-city':'%ZZ','x-vercel-ip-country':'invalid','x-vercel-forwarded-for':'999.1.1.1'})),{city:null,country:null,ip:null});
 assert.deepEqual(Object.keys(deviceNetwork(request({'x-vercel-ip-latitude':'30','x-vercel-ip-longitude':'31'}))).sort(),['city','country','ip']);
 console.log('PASS: approximate platform city/country, validated IP, missing/invalid metadata, and no precise coordinates.');
}finally{if(saved===undefined)delete process.env.VERCEL;else process.env.VERCEL=saved;}
