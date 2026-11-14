import {isHistoricalExpense,type Entry} from './accounts';

// Imported notebook scans stay in the private backup; they are not invoices.
const notebookScans=new Set(['03-1000161529.jpg','05-1000161534.jpg','06-1000161535.jpg','07-1000161536.jpg','08-1000161537.jpg','09-1000161533.jpg']);
export function visibleEntry<T extends Entry>(entry:T):T{
 const ref=/^ورق قديم\s+2026\s*[—–-]/.test(entry.ref)?'':entry.ref;
 if(!isHistoricalExpense(entry))return {...entry,ref};
 return {...entry,ref,description:entry.description.replace(/\s*—\s*تاريخ تقديري/g,'').trim(),attachments:entry.attachments?.filter(file=>!notebookScans.has(file.name))};
}
