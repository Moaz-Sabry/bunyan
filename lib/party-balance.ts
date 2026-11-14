import type {Entry} from './accounts';
/** Positive = still payable; negative = paid beyond recorded dues, not a guaranteed refund. */
export function partyBalance(rows:Entry[]){const due=rows.filter(e=>e.type==='due').reduce((n,e)=>n+e.amount,0),paid=rows.filter(e=>e.type==='expense').reduce((n,e)=>n+e.amount,0),balance=due-paid;return {due,paid,balance,amount:Math.abs(balance),direction:balance>0?'عليك للجهة':balance<0?'لك لدى الجهة':'الحساب متعادل'}}
