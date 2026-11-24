'use client';
import {BellRing,AlertTriangle} from 'lucide-react';
import {formatMoney as money} from '../lib/accounts';
import {isLowBalance} from '../lib/balance-alert';
export default function LowBalanceAlert({balance,ready}:{balance:number,ready:boolean}){
 if(!ready||!isLowBalance(balance))return null;
 return <div className="balance-alert-area"><div className="low-balance-alert" role="alert"><span><AlertTriangle size={25}/></span><div><strong>تنبيه: الرصيد أقل من ٥٠٠٠ جنيه</strong><p>المتبقي حاليًا <b>{money(balance)} ج.م</b></p></div><BellRing size={22}/></div></div>;
}
