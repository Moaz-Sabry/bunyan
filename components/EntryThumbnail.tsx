'use client';
import {useState} from 'react';
import {Coins,FileText} from 'lucide-react';
import {type Entry} from '../lib/accounts';
import {entryMaterials,materialLabels} from '../lib/entry-materials';
export default function EntryThumbnail({entry}:{entry:Pick<Entry,'type'|'description'|'category'>}){const [failed,setFailed]=useState<string[]>([]),keys=entryMaterials(entry).filter(k=>!failed.includes(k));return <span className={'entry-thumbnail '+(keys.length>1?'has-multiple':'')} title={keys.map(k=>materialLabels[k]+' — صورة توضيحية').join('، ')}>{keys.length?keys.map(key=><img key={key} src={'/images/materials/'+key+'.jpg'} alt={'صورة توضيحية: '+materialLabels[key]} width="40" height="40" loading="lazy" decoding="async" onError={()=>setFailed(old=>old.includes(key)?old:[...old,key])}/>):['income','opening'].includes(entry.type)?<Coins size={22}/>:<FileText size={22}/>}</span>}
