import type {Entry} from './accounts';
let cached:{tag:string,entries:Entry[]}|null=null,pending:Promise<Entry[]>|null=null;
export function loadEntries():Promise<Entry[]>{
 if(pending)return pending;
 pending=loadSnapshot().finally(()=>{pending=null});return pending;
}
async function loadSnapshot():Promise<Entry[]>{
 for(let attempt=0;attempt<3;attempt++){
  let cursor='',version:string|null=null,retry=false,tag='';const entries:Entry[]=[];
  do{
   const query=new URLSearchParams({limit:'200',...(cursor?{cursor}:{})});
   const response=await fetch('/api/entries?'+query,{cache:'no-store',headers:!cursor&&cached?{'If-None-Match':cached.tag}:{}});
   if(response.status===304&&cached)return cached.entries;
   if(response.status===401||response.status===403)cached=null;
   if(response.status===409){retry=true;break}
   if(!response.ok)throw Error('تعذر تحميل الحسابات');
   const currentVersion=response.headers.get('X-Ledger-Version');
   if(!cursor)tag=response.headers.get('ETag')||'';
   if(version!==null&&currentVersion!==version){retry=true;break}
   version=currentVersion;
   const page=await response.json();if(!Array.isArray(page))throw Error('تعذر قراءة الحسابات');entries.push(...page);
   const next=response.headers.get('X-Next-Cursor')||'';if(next&&next===cursor)throw Error('تعذر متابعة الحسابات');cursor=next;
  }while(cursor);
  if(!retry){cached=tag?{tag,entries}:null;return entries}
 }
 throw Error('الحسابات تتغير الآن. أعد المحاولة.');
}
