import {CheckCircle2,Clock3} from 'lucide-react';
import type {Entry} from '../lib/accounts';
export default function ReviewStatus({entry}:{entry:Entry}){const reviewed=entry.reviewStatus==='reviewed';return <span className={'review-status '+(reviewed?'reviewed':'pending')}>{reviewed?<CheckCircle2 size={14}/>:<Clock3 size={14}/>} {reviewed?'تمت المراجعة':'قيد المراجعة'}</span>}
