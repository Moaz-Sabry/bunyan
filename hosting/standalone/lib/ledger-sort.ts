import {type Entry,compareLedgerNewest,compareStatementOldest} from './accounts';
export type LedgerSort='newest'|'oldest'|'highest'|'lowest';
export function ledgerComparator(order:LedgerSort){return (a:Entry,b:Entry)=>order==='oldest'?compareStatementOldest(a,b):order==='highest'?b.amount-a.amount||compareLedgerNewest(a,b):order==='lowest'?a.amount-b.amount||compareLedgerNewest(a,b):compareLedgerNewest(a,b)}
