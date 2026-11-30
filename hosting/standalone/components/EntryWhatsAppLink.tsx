'use client';
import {MessageCircle} from 'lucide-react';
import type {Entry} from '../lib/accounts';
import {entryWhatsAppUrl} from '../lib/whatsapp-share';

export default function EntryWhatsAppLink({entry,data}:{entry:Entry,data:Entry[]}){
 const href=entryWhatsAppUrl(entry,data);
 if(!href)return null;
 return <a className="secondary entry-whatsapp-link" href={href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" aria-label="إرسال العملية عبر واتساب" title="اختر المستلم في واتساب ثم اضغط إرسال"><MessageCircle size={18} aria-hidden="true"/>إرسال واتساب</a>;
}
