import type {Entry} from './accounts';
import {workOf} from './categories';
export function statementItems(workItems:string[],rows:Entry[]){
 return Array.from(new Set([...workItems,...rows.map(e=>workOf(e.category))])).filter(c=>rows.filter(e=>workOf(e.category)===c).reduce((n,e)=>n+e.amount,0)!==0);
}
