import {Entry,paymentExpenses,compareLedgerNewest} from '../lib/accounts';
export default function ExhaustedPayments({data}:{data:Entry[]}){
 const empty=data.filter(e=>['income','opening'].includes(e.type)&&e.amount>0&&paymentExpenses(data,e.id).reduce((n,a)=>n+a.amount,0)>=e.amount).sort(compareLedgerNewest);
 return empty.length?<section className="exhausted-payments" role="status"><b>دفعات خلص رصيدها</b>{empty.map(e=><small key={e.id}>{e.description} · {e.party}: تم صرف رصيدها بالكامل</small>)}</section>:null;
}
