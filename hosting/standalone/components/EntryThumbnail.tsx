import {type Entry} from '../lib/accounts';
import {entryMaterials,materialLabels} from '../lib/entry-materials';

/** The material faces supply depth without images, filters or animation. */
function Drawing({kind}:{kind:string}) {
 const ink='#85674e',edge='#b69a7d',top='#f0e2ce',front='#cfb28d',side='#ad8965',shine='#fffaf1';
 return <svg viewBox="0 0 64 64" width="44" height="44" fill="none" stroke={ink} strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
  <ellipse cx="32" cy="53" rx="24" ry="4" fill="#9b7957" opacity=".12" stroke="none"/>
  {kind==='steel'?<>
   {[{x:10,y:35},{x:20,y:42},{x:10,y:24},{x:20,y:31},{x:30,y:38}].map(({x,y})=><g key={x+'-'+y}>
    <path d={`M${x} ${y} 49 ${y-17}q5-2 7 2l1 4-40 19z`} fill="#b8aa96"/>
    <path d={`m${x+2} ${y+2} 41-18`} stroke={shine} opacity=".9"/>
    <path d={`m${x+8} ${y-3} 2 6m4-9 2 6m4-9 2 6m4-9 2 6m4-9 2 6m4-9 2 6`} stroke="#85735e" strokeWidth="1" opacity=".8"/>
    <ellipse cx={x+2.5} cy={y+2.5} rx="3.6" ry="4.2" transform={`rotate(-24 ${x+2.5} ${y+2.5})`} fill="#ded3c2"/>
    <ellipse cx={x+2.5} cy={y+2.5} rx="1.55" ry="2.1" transform={`rotate(-24 ${x+2.5} ${y+2.5})`} fill="#897860" stroke="none"/>
   </g>)}
  </>:kind==='timber'?<>
   {[{x:7,y:34},{x:15,y:40},{x:9,y:23}].map(({x,y})=><g key={x+'-'+y}>
    <path d={`m${x} ${y} 31-13 16 6-31 14z`} fill="#edcf9f"/>
    <path d={`m${x} ${y} 16 7v10l-16-7z`} fill="#c9935a"/>
    <path d={`m${x+16} ${y+7} 31-14v10l-31 14z`} fill="#c09a70"/>
    <path d={`m${x+4} ${y-1} 28-12m-22 15 28-12`} stroke="#b3885b" opacity=".7"/>
    <path d={`m${x+2} ${y+4} 11 5m-11-1 11 5m8-1 25-11`} stroke="#a47348" opacity=".65"/>
    <path d={`m${x+1} ${y} 15 6 30-13`} stroke={shine} opacity=".8"/>
   </g>)}
  </>:kind==='concrete'||kind==='bricks'?<>
   {[{x:6,y:36},{x:29,y:34},{x:17,y:21}].map(({x,y})=><g key={x+'-'+y}>
    <path d={`m${x} ${y} 17-8 17 6-17 9z`} fill={kind==='bricks'?'#e3c3a4':'#e2dbce'}/>
    <path d={`m${x} ${y} 17 7v13l-17-7z`} fill={kind==='bricks'?'#c99570':'#c0b4a0'}/>
    <path d={`m${x+17} ${y+7} 17-9v13l-17 9z`} fill={kind==='bricks'?'#b5815e':'#a89c88'}/>
    <path d={`m${x+1} ${y} 16 6 16-8`} stroke={shine} opacity=".75"/>
    <path d={`m${x+9} ${y-1} 5-2 6 2-5 3z m8-4 5-2 6 2-5 3z`} fill="#96856c" stroke="none" opacity=".65"/>
    <path d={`m${x+4} ${y+6} 2 1m6 6 2 1m8-5 2-1`} stroke="#927e61" opacity=".45"/>
   </g>)}
  </>:kind==='money'?<>
   <path d="m6 34 30-14 21 12-30 16z" fill="#c7a480"/>
   <path d="m6 34 21 14v7L6 42z" fill="#ba9167"/>
   <path d="m27 48 30-16v8L27 55z" fill="#a98059"/>
   <path d="m8 32 28-13 21 11-30 16z" fill="#efe0bf"/>
   <path d="m12 32 24-10 15 8-24 12z" fill="#d4bf95"/>
   <ellipse cx="32" cy="31" rx="8" ry="5" transform="rotate(-15 32 31)" fill="#f4e8ca"/>
   <path d="m20 25 20 12m-23-9 20 12" stroke={shine} opacity=".9"/>
   <path d="m8 38 18 11m-18-6 18 11m5-4 23-12" stroke="#f7e6c8" opacity=".7"/>
   <path d="M45 43v7c0 3 13 3 13 0v-7" fill="#c9a179"/>
   <ellipse cx="51.5" cy="43" rx="6.5" ry="2.7" fill="#f0d7af"/>
   <path d="M46 47c3 2 8 2 11 0" stroke="#f6e3c3"/>
  </>:kind==='cement'?<>
   <path d="m22 8 24 2-4 9 9 30c-8 9-29 8-39 0l10-31z" fill={front}/>
   <path d="m22 8 24 2-4 7-21-2z" fill={top}/>
   <path d="m42 18 9 31c-3 3-6 4-10 5l-4-34z" fill={side} opacity=".8"/>
   <path d="m22 19-6 27c9 5 17 6 25 3" stroke={shine} opacity=".65"/>
   <path d="m22 25 17 2 3 16-23-2z" fill="#eee3cf" stroke={edge}/>
   <path d="m24 36 6-7 7 8z" fill="#a58a68" stroke="none"/>
   <path d="m22 13 19 2M18 48c5 3 14 4 20 3" stroke={ink} opacity=".6"/>
  </>:kind==='pipes'?<>
   <path d="M42 8v18c0 11-6 18-17 18H13V31h12c3 0 4-2 4-5V8z" fill="#bd906c"/>
   <path d="M33 10v16c0 10-5 13-16 13" stroke="#f7e8d7" strokeWidth="3.5" opacity=".8"/>
   <path d="M40 12v15c0 9-6 15-14 15" stroke="#9d7151" opacity=".7"/>
   <ellipse cx="35.5" cy="8" rx="8.5" ry="3.5" fill="#edc8a0"/>
   <ellipse cx="35.5" cy="8" rx="5.4" ry="1.6" fill="#956d4d" stroke="none"/>
   <path d="M12 29h9v17h-9z" fill="#d9c7b0"/>
   <ellipse cx="12" cy="37.5" rx="3.5" ry="8.5" fill="#ede3d6"/>
   <ellipse cx="12" cy="37.5" rx="1.5" ry="5.5" fill="#8b7661" stroke="none"/>
   <path d="M28 17h15M25 31l8 10" stroke="#e3c6a9" strokeWidth="2"/>
  </>:kind==='cables'?<>
   <path d="m12 14 37-2 4 38-38 3z" fill="#d4b793"/>
   <path d="m10 11 37-2 4 38-38 3z" fill="#f0e1cb"/>
   <path d="m14 15 29-1 3 29-30 3z" fill="#e1cdb0" stroke={edge}/>
   <path d="m19 19 17-1 2 21-17 2z" fill="#f9edda"/>
   <path d="M24 25v5m9-5v5" stroke="#81664a" strokeWidth="2.8"/>
   <circle cx="29" cy="35" r="1.6" fill="#81664a" stroke="none"/>
   <path d="m13 12 33-2M15 48l35-2" stroke={shine} opacity=".8"/>
  </>:kind==='paint'?<>
   <path d="M15 13h33v15H15z" fill="#c6ab89"/>
   <path d="M18 11h27v15H18z" fill="#eee0cb"/>
   <path d="M45 19h8v16H31v8" stroke="#a88b69" strokeWidth="4"/>
   <path d="M46 19h6v15H31" stroke={shine} strokeWidth="1.1" opacity=".9"/>
   <rect x="26" y="40" width="11" height="18" rx="4" fill="#bc8d5f"/>
   <path d="M29 44v9M22 13v11m5-11v11m5-11v11m5-11v11" stroke={shine} opacity=".65"/>
  </>:kind==='insulation'?<>
   <path d="m6 37 27-14 26 12-28 16z" fill="#be9e78"/>
   <path d="m6 30 27-14 26 12-28 16z" fill="#d3b18a"/>
   <path d="m6 23 27-14 26 12-28 16z" fill="#f0dfc4"/>
   <path d="m7 23 24 13 27-15M7 30l24 13 27-15M7 37l24 13 27-15" stroke={shine} opacity=".8"/>
   <path d="M27 14c-3 5-6 8-6 11a6 6 0 0 0 12 0c0-3-3-6-6-11z" fill="#b68b5f"/>
   <path d="M24 24c0 2 1 3 3 3" stroke="#f1d5ae"/>
  </>:<>
   <path d="M10 39c0-16 9-27 22-27s22 11 22 27" fill="#d2b18a"/>
   <path d="M27 13v22h10V13" fill="#efdbc0"/>
   <path d="M15 34c0-8 3-13 7-16M43 18c4 4 6 9 6 16" stroke={shine} strokeWidth="2" opacity=".65"/>
   <path d="M7 37h50v8H7z" fill="#e6cdac"/>
   <path d="M9 38h46" stroke={shine} opacity=".8"/>
   <path d="M17 48h30" stroke="#a38461" strokeWidth="2"/>
  </>}
 </svg>;
}

function materialKeys(entry:Pick<Entry,'type'|'description'|'category'>){
 if(['income','opening'].includes(entry.type))return ['money'];
 const materials=entryMaterials(entry);
 const text=(entry.description+' '+entry.category).normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه');
 const generic=materials.every(key=>key==='workers'||key==='concrete');
 if(generic&&/حديد|تسليح/.test(text))return ['steel'];
 if(generic&&/نجار|خشب/.test(text))return ['timber'];
 return materials.length?materials:['workers'];
}

export default function EntryThumbnail({entry}:{entry:Pick<Entry,'type'|'description'|'category'>}) {
 const keys=materialKeys(entry);
 const labels:Record<string,string>={...materialLabels,money:'فلوس',steel:'حديد تسليح',timber:'أخشاب نجارة'};
 const label=keys.map(key=>labels[key]||'أعمال بناء').join('، ');
 return <span className={'entry-thumbnail illustrated-thumbnail '+(keys.length>1?'has-multiple':'')} data-material={keys.join(' ')} role="img" aria-label={label} title={label}>{keys.map(key=><Drawing key={key} kind={key}/>)}</span>;
}
