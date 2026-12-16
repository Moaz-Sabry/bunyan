import {type Entry,formatMoney,isCashExpense,isHistoricalExpense,isSettlement} from './accounts';

/** Build from the complete, authenticated ledger, never a visible page or filter. */
export function entryWhatsAppMessage(entry:Entry,data:Entry[]):string|null{
 const current=data.find(row=>row.id===entry.id&&!row.deletedAt);
 if(!current||!['income','expense','opening','settlement'].includes(current.type)||(current.version??0)<(entry.version??0))return null;
 let balance=0;
 for(const row of data){
  if(row.deletedAt)continue;
  if(['income','opening'].includes(row.type))balance+=row.amount;
  else if(isCashExpense(row)||isSettlement(row))balance-=row.amount;
 }
 if(!Number.isSafeInteger(balance)||!Number.isSafeInteger(current.amount)||current.amount<=0)return null;
 const description=Array.from(current.description.replace(/\s+/gu,' ').trim());
 const brief=description.length>36?description.slice(0,35).join('').trimEnd()+'…':description.join('');
 const action=current.type==='income'?'تم إضافة مبلغ':current.type==='opening'?'تم تسجيل رصيد افتتاحي بمبلغ':isSettlement(current)?'تمت تسوية مبلغ':isCashExpense(current)?'تم خصم مبلغ':isHistoricalExpense(current)?'تم تسجيل مصروف سابق بمبلغ':'تم تسجيل مصروف من خارج الخزنة بمبلغ';
 return [`${action} ${formatMoney(current.amount)} جنيه.`,brief?`البيان: ${brief}`:'',`الرصيد الحالي: ${formatMoney(balance)} جنيه.`,'شكرًا لاستخدامكم بُنيان.'].filter(Boolean).join('\n');
}

export function entryWhatsAppUrl(entry:Entry,data:Entry[]):string|null{
 const message=entryWhatsAppMessage(entry,data);
 return message?'https://wa.me/?text='+encodeURIComponent(message):null;
}

