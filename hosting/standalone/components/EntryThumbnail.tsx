import {type Entry} from '../lib/accounts';
import {entryMaterials,materialLabels} from '../lib/entry-materials';
function Drawing({kind}:{kind:string}) {
 const ink='#947047',sand='#dfc49e',light='#fff8e9';
 return <svg viewBox="0 0 48 48" width="36" height="36" fill="none" stroke={ink} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 {kind==='money'?<><rect x="5" y="12" width="34" height="22" rx="3" fill={sand}/><path d="M9 16h26v14H9z" fill={light}/><circle cx="22" cy="23" r="5"/><path d="M42 20v18H12M21 20h2l-2 6h2"/></>:
 kind==='insulation'?<><path d="m5 18 19-9 19 9-19 9z" fill={light}/><path d="m5 25 19 9 19-9M5 32l19 9 19-9"/><path d="M12 16c0-4 3-7 3-7s3 3 3 7a3 3 0 0 1-6 0" fill={sand}/></>:
 kind==='bricks'?<><path d="M5 25h38v14H5zM10 10h28v15H10z" fill={sand}/><path d="M5 32h38M24 25v7M15 32v7M33 32v7M10 18h28M24 10v8M18 18v7M31 18v7"/></>:
 kind==='cement'?<><path d="m15 7 18 0-2 7 6 23q-13 7-26 0l6-23z" fill={sand}/><path d="M16 12h16M16 17h16"/><rect x="16" y="23" width="16" height="10" rx="2" fill={light}/><path d="m20 29 4-4 4 4"/></>:
 kind==='pipes'?<><path d="M8 10h11v15h20v11H8z" fill={sand}/><path d="M7 8h14v5H7zM36 23h6v15h-6z" fill={light}/><path d="M13 15v15h20"/></>:
 kind==='paint'?<><path d="M8 8h26v11H8z" rx="2" fill={sand}/><path d="M34 13h6v12H23v8"/><rect x="19" y="31" width="8" height="12" rx="3" fill={sand}/><path d="M12 11v5M16 11v5M20 11v5"/></>:
 kind==='cables'?<><path d="M30 10c-24-12-32 30-8 29 20-1 9-27-2-16-7 8 7 13 8 4M30 10l7 8" strokeWidth="4"/><path d="m34 16 5-5 5 5-5 5z" fill={sand}/><path d="m39 11 3-3M43 15l3-3"/></>:
 kind==='concrete'?<><path d="M4 25h27v13H4zM31 27h8l5 7v4H31z" fill={sand}/><path d="m10 12 16-4 8 13-15 9-12-9z" fill={light}/><path d="m16 11 9 16M31 20l6-3"/><circle cx="12" cy="38" r="5" fill={light}/><circle cx="36" cy="38" r="5" fill={light}/></>:
 <><path d="M7 27c0-10 7-17 17-17s17 7 17 17" fill={sand}/><path d="M20 10v14M28 10v14M5 27h38v6H5z" fill={light}/><path d="M13 37h22"/></>}
 </svg>
}
export default function EntryThumbnail({entry}:{entry:Pick<Entry,'type'|'description'|'category'>}) {
 const materials=entryMaterials(entry);
 const keys=materials.length?materials:['income','opening','settlement'].includes(entry.type)?['money']:['workers'];
 const label=keys.map(key=>key==='money'?'فلوس':materialLabels[key]).join('، ');
 return <span className={'entry-thumbnail illustrated-thumbnail '+(keys.length>1?'has-multiple':'')} role="img" aria-label={label} title={label}>{keys.map(key=><Drawing key={key} kind={key}/>)}</span>
}

