import type {Entry} from './accounts';
import {workOf} from './categories';

/** Every expense heading includes its work item without changing saved data. */
export function entryHeading(entry:Pick<Entry,'type'|'description'|'category'>){
 const description=entry.description.trim(),item=workOf(entry.category).trim();
 if(!['expense','due'].includes(entry.type)||!item)return entry.description;
 const normalize=(value:string)=>value.replace(/[أإآ]/g,'ا').replace(/\s+/g,' ').trim();
 return normalize(description).includes(normalize(item))?entry.description:description+' — '+item;
}
