import type {Entry} from './accounts';
export async function loadEntries():Promise<Entry[]>{
 for(let attempt=0;attempt<3;attempt++){
  let cursor='',version:string|null=null,retry=false;const entries:Entry[]=[];
  do{
   const query=new URLSearchParams({limit:'200',...(cursor?{cursor}:{})});
   const response=await fetch('/api/entries?'+query,{cache:'no-store'});
   if(response.status===409){retry=true;break}
   if(!response.ok)throw Error('تعذر تحميل الحسابات');
   const currentVersion=response.headers.get('X-Ledger-Version');
   if(version!==null&&currentVersion!==version){retry=true;break}
   version=currentVersion;
   const page=await response.json();if(!Array.isArray(page))throw Error('تعذر قراءة الحسابات');entries.push(...page);
   const next=response.headers.get('X-Next-Cursor')||'';if(next&&next===cursor)throw Error('تعذر متابعة الحسابات');cursor=next;
  }while(cursor);
  if(!retry)return entries;
 }
 throw Error('الحسابات تتغير الآن. أعد المحاولة.');
}
