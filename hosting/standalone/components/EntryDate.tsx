import {type Entry,operationTimeText,validOperationTime} from '../lib/accounts';
export default function EntryDate({entry}:{entry:Pick<Entry,'date'|'time'>}){
 return <time className="entry-datetime" dateTime={entry.date+(validOperationTime(entry.time)?'T'+entry.time:'')}><span dir="ltr">{entry.date}</span>{validOperationTime(entry.time)&&<small dir="auto">{operationTimeText(entry)}</small>}</time>;
}
