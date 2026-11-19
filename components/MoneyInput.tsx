'use client';
import {useEffect,useRef,useState,type InputHTMLAttributes} from 'react';
import {parseMoney} from '../lib/input-validation';
type Props=Omit<InputHTMLAttributes<HTMLInputElement>,'value'|'onChange'|'type'> & {value:number,onValueChange:(value:number)=>void};
export default function MoneyInput({value,onValueChange,...props}:Props){
 const [text,setText]=useState(value?String(value/100):''),[error,setError]=useState('');const emitted=useRef(value),input=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(value!==emitted.current){emitted.current=value;setText(value?String(value/100):'');setError('');input.current?.setCustomValidity('')}},[value]);
 return <><input {...props} ref={input} maxLength={50} type="text" inputMode="decimal" value={text} aria-invalid={!!error} onChange={event=>{setText(event.target.value);try{const amount=parseMoney(event.target.value);event.target.setCustomValidity('');setError('');emitted.current=amount;onValueChange(amount)}catch(cause){const message=cause instanceof Error?cause.message:'راجع المبلغ';event.target.setCustomValidity(message);setError(message);emitted.current=0;onValueChange(0)}}}/>{error&&<small role="alert">{error}</small>}</>;
}
