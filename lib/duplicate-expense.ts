import type {Entry} from './accounts';
export const normalizeParty=(v:string)=>v.normalize('NFKC').trim().toLowerCase().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[\u064B-\u065F\u0640]/g,'').replace(/\s+/g,' ');
export function expenseKey(e:Pick<Entry,'type'|'amount'|'date'|'category'|'party'>){return e.type==='expense'?JSON.stringify([e.amount,e.date,e.category,normalizeParty(e.party)]):''}
export function similarExpenses(rows:Entry[],entry:Entry){return entry.type!=='expense'?[]:rows.filter(e=>e.id!==entry.id&&e.type==='expense'&&e.amount===entry.amount&&e.category===entry.category&&normalizeParty(e.party)===normalizeParty(entry.party)&&Math.abs(Date.parse(e.date)-Date.parse(entry.date))<=3*86400000).slice(0,10)}
