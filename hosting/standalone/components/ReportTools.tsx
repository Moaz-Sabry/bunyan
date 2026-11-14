'use client';
import {printReport} from '../lib/print-report';
import {Download,Printer,SlidersHorizontal,ChevronDown} from 'lucide-react';
export default function ReportTools({children,onExport,onPrint,disabled=false,active=0}:{children:React.ReactNode,onExport:()=>void,onPrint?:()=>void,disabled?:boolean,active?:number}){
 return <details className="report-tools"><summary><SlidersHorizontal size={17}/><span>تصفية وتصدير</span>{active>0&&<b>{active}</b>}<ChevronDown size={14}/></summary><div className="report-tools-panel"><div className="report-tools-fields">{children}</div><div className="report-tools-actions"><button className="secondary" onClick={()=>onPrint?onPrint():void printReport()}><Printer size={17}/>طباعة / PDF</button><button className="secondary" disabled={disabled} onClick={onExport}><Download size={17}/>Excel</button></div></div></details>
}
