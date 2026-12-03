/** Approximate platform connection metadata; never used for authorization. */
export function deviceNetwork(request:Request){
 if(process.env.VERCEL!=='1')return {city:null,country:null,ip:null};
 const clean=(value:string|null)=>{if(!value)return null;try{value=decodeURIComponent(value)}catch{return null}return value.replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,80)||null};
 const city=clean(request.headers.get('x-vercel-ip-city'));
 const code=(request.headers.get('x-vercel-ip-country')||'').toUpperCase(),country=/^[A-Z]{2}$/.test(code)?code:null;
 const value=(request.headers.get('x-vercel-forwarded-for')||'').split(',')[0].trim();let ip:string|null=null;
 if(value.length<=45){
  if(/^(\d{1,3}\.){3}\d{1,3}$/.test(value)&&value.split('.').every(n=>Number(n)<=255))ip=value;
  else if(/^[a-f\d:]+$/i.test(value)&&value.includes(':'))try{new URL('http://['+value+']/');ip=value}catch{}
 }
 return {city,country,ip};
}
