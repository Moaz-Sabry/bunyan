import {Entry,formatMoney,movementBalances} from '../lib/accounts';
export default function MovementBalance({entry,data}:{entry:Entry,data:Entry[]}){
 const balance=movementBalances(data).get(entry.id);
 if(!balance||entry.type==='due')return null;
 return <small className="movement-balance">الرصيد قبل: {formatMoney(balance.before)} ج.م — الرصيد بعد: {formatMoney(balance.after)} ج.م</small>;
}
