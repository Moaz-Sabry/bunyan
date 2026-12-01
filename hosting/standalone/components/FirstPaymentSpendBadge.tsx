import {Flag} from 'lucide-react';
import {type Entry,firstFundingPayments,formatMoney} from '../lib/accounts';
import {displayDate} from '../lib/display-date';

export default function FirstPaymentSpendBadge({entry,data}:{entry:Entry,data:Entry[]}){
 const payments=firstFundingPayments(entry,data);
 if(!payments.length)return null;
 const opening=payments.some(payment=>payment.type==='opening');
 const label=payments.length===1
  ?opening?'أول مصروف من الرصيد الافتتاحي':'أول مصروف من الدفعة'
  :opening?`أول مصروف من ${payments.length} مصادر صرف`:payments.length===2?'أول مصروف من دفعتين':`أول مصروف من ${payments.length} دفعات`;
 const sources=payments.map(payment=>`${payment.description|| (payment.type==='opening'?'الرصيد الافتتاحي':'دفعة واردة')} · ${displayDate(payment.date)} · مبلغ ${payment.type==='opening'?'الرصيد':'الدفعة'}: ${formatMoney(payment.amount)} ج.م`).join('، ');
 return <span className="first-payment-spend" role="note" title={sources} aria-label={label+': '+sources}><Flag size={12} aria-hidden="true"/><span>{label}</span></span>;
}
