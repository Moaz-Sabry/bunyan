export function validDate(value:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const [year,month,day]=value.split('-').map(Number);
 if(year<1||month<1||month>12||day<1)return false;
 const leap=year%4===0&&(year%100!==0||year%400===0);
 return day<=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1];
}
export function nearbyDates(value:string){const date=new Date(value+'T12:00:00Z');const before=new Date(date),after=new Date(date);before.setUTCDate(before.getUTCDate()-3);after.setUTCDate(after.getUTCDate()+3);const key=(v:Date)=>v.getUTCFullYear()<1?'0001-01-01':v.getUTCFullYear()>9999?'9999-12-31':v.toISOString().slice(0,10);return {before:key(before),after:key(after)}}
export function parseMoney(value:string,{allowZero=false}={}){
 if(value.length>100)throw Error('المبلغ أطول من الحد المسموح.');
 let text=value.normalize('NFKC').trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/٫/g,'.').replace(/٬/g,',').replace(/[\u00a0\u202f]/g,' ');
 if(/^\d{1,3}( \d{3})+(?:[.,]\d{1,2})?$/.test(text))text=text.replace(/ /g,'');
 if(/^\d{1,3}(,\d{3})+(?:\.\d*)?$/.test(text))text=text.replace(/,/g,'');
 else if(/^\d+,\d{1,2}$/.test(text))text=text.replace(',','.');
 if(!/^\d+(?:\.\d{0,2})?$/.test(text))throw Error('اكتب مبلغًا صحيحًا بحد أقصى خانتين عشريتين، بدون تقريب.');
 const [whole,fraction='']=text.split('.');const amount=BigInt(whole)*BigInt(100)+BigInt(fraction.padEnd(2,'0'));
 if(amount>BigInt(100000000000)||amount<BigInt(allowZero?0:1))throw Error(allowZero?'المبلغ يجب أن يكون بين صفر ومليار جنيه.':'المبلغ يجب أن يكون أكبر من صفر وبحد أقصى مليار جنيه.');
 return Number(amount);
}
