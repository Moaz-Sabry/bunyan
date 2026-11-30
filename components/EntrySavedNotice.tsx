'use client';
import {Check,X} from 'lucide-react';
import type {Entry} from '../lib/accounts';
import EntryWhatsAppLink from './EntryWhatsAppLink';

export default function EntrySavedNotice({entry,data,onClose}:{entry:Entry,data:Entry[],onClose:()=>void}){
 return <section className="entry-saved-notice" aria-label="العملية المحفوظة"><div className="entry-saved-copy"><strong role="status"><Check size={18} aria-hidden="true"/>تم حفظ العملية</strong><small>للمشاركة، اختر المستلم واضغط إرسال في واتساب.</small></div><EntryWhatsAppLink entry={entry} data={data}/><button className="entry-saved-close" type="button" aria-label="إغلاق رسالة نجاح الحفظ" onClick={onClose}><X size={18}/></button></section>;
}
