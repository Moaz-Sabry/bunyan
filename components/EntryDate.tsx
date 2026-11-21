import {displayDate} from '../lib/display-date';
import {type Entry} from '../lib/accounts';
export default function EntryDate({entry}:{entry:Pick<Entry,'date'|'time'>}){return <time className="entry-datetime" dateTime={entry.date}><span dir="ltr">{displayDate(entry.date)}</span></time>}
