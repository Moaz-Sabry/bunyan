'use client';
import {useEffect,useRef} from 'react';
import {printReport} from '../lib/print-report';
export default function PrintReportOnMount({enabled,title}:{enabled:boolean,title:string}){const printed=useRef(false);useEffect(()=>{if(enabled&&!printed.current){printed.current=true;void printReport(title)}},[enabled,title]);return null}
