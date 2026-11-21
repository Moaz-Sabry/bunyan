'use client';
import {useAppLayerBack} from '../lib/use-app-navigation';
import {useState,useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {Pencil,X} from 'lucide-react';
import {useProjectIdentity} from './ProjectGate';
export default function DirectoryNameEditor({name,kind,onSaved}:{name:string,kind:'party'|'material',onSaved:(name:string)=>void}){
 const identity=useProjectIdentity(),[open,setOpen]=useState(false),[value,setValue]=useState(name),[busy,setBusy]=useState(false),[error,setError]=useState('');

 useAppLayerBack(()=>setOpen(false),open);
 const dialog=useRef<HTMLDialogElement>(null);useEffect(()=>{if(open)dialog.current?.showModal()},[open]);
 async function save(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');try{const r=await fetch('/api/catalog',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,previousName:name,name:value})}),v=await r.json();if(!r.ok)throw Error(v.error);setOpen(false);onSaved(v.name)}catch(e){setError(e instanceof Error?e.message:'تعذر الحفظ')}finally{setBusy(false)}}
 if(identity.role!=='admin'||!name)return null;
 return <><button type="button" className="text-button inline-name-edit" aria-label={'تعديل اسم '+name} onClick={()=>{setValue(name);setError('');setOpen(true)}}><Pencil size={14}/> تعديل الاسم</button>{open&&createPortal(<dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)setOpen(false)}} className="modal name-editor" role="dialog" aria-modal="true" aria-labelledby="name-editor-title"><div className="modal-heading"><h2 id="name-editor-title">تعديل {kind==='party'?'اسم الجهة':'اسم المادة'}</h2><button type="button" disabled={busy} aria-label="إغلاق تعديل الاسم" onClick={()=>setOpen(false)}><X/></button></div><form onSubmit={save}><label>الاسم<input autoFocus required minLength={2} maxLength={100} value={value} onChange={e=>setValue(e.target.value)}/></label><p className="form-hint">{kind==='party'?'يتغير الاسم في السجلات المرتبطة، وتظل المبالغ والدفعات كما هي.':'الاسم الجديد للاختيارات القادمة، وأوصاف العمليات السابقة تظل محفوظة.'}</p>{error&&<p className="gate-error" role="alert">{error}</p>}<div className="modal-footer"><button className="primary" disabled={busy}>حفظ الاسم</button><button type="button" className="secondary" disabled={busy} onClick={()=>setOpen(false)}>إلغاء</button></div></form></dialog>,document.body)}</>
}
