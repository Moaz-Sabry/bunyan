import {Entry,formatMoney,cachedMovementBalances} from '../lib/accounts';
export default function MovementBalance({entry,data}:{entry:Entry,data:Entry[]}){
 const balance=cachedMovementBalances(data).get(entry.id);
 if(!balance||entry.type==='due')return null;
 return <small className="movement-balance">الخزنة قبل التسجيل: {formatMoney(balance.before)} ج.م — بعد التسجيل: {formatMoney(balance.after)} ج.م</small>;
}
