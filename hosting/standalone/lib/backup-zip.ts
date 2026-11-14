// Stream standard, uncompressed ZIP files without buffering invoice images in RAM.
export type ZipSource={name:string,bytes?:Uint8Array,open?:()=>Promise<ReadableStream<Uint8Array>>};
const crcTable=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let i=0;i<8;i++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
const encode=new TextEncoder();
function block(size:number,values:[number,number,number][]){const bytes=new Uint8Array(size),v=new DataView(bytes.buffer);for(const [at,value,width] of values)width===2?v.setUint16(at,value,true):v.setUint32(at,value>>>0,true);return bytes}
export function zipStream(sources:ZipSource[]){
 async function* zip(){
  let offset=0;const central:Uint8Array[]=[];
  for(const source of sources){
   const name=encode.encode(source.name),start=offset;
   const header=block(30,[[0,0x04034b50,4],[4,20,2],[6,0x0808,2],[8,0,2],[12,33,2],[26,name.length,2]]);
   yield header;yield name;offset+=header.length+name.length;let crc=0xffffffff,size=0;
   const update=(chunk:Uint8Array)=>{size+=chunk.length;for(const b of chunk)crc=crcTable[(crc^b)&255]^(crc>>>8)};
   if(source.bytes){update(source.bytes);yield source.bytes}else if(source.open){const reader=(await source.open()).getReader();try{while(true){const {done,value}=await reader.read();if(done)break;update(value);yield value}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}}
   if(size>0xffffffff||offset+size>0xffffffff)throw Error('Backup exceeds ZIP size limit');
   crc=(crc^0xffffffff)>>>0;offset+=size;
   const descriptor=block(16,[[0,0x08074b50,4],[4,crc,4],[8,size,4],[12,size,4]]);yield descriptor;offset+=16;
   const c=block(46,[[0,0x02014b50,4],[4,20,2],[6,20,2],[8,0x0808,2],[10,0,2],[14,33,2],[16,crc,4],[20,size,4],[24,size,4],[28,name.length,2],[42,start,4]]);central.push(c,name);
  }
  const centralStart=offset;for(const bytes of central){yield bytes;offset+=bytes.length}
  yield block(22,[[0,0x06054b50,4],[8,sources.length,2],[10,sources.length,2],[12,offset-centralStart,4],[16,centralStart,4]]);
 }
 const iterator=zip();return new ReadableStream<Uint8Array>({async pull(controller){try{const value=await iterator.next();value.done?controller.close():controller.enqueue(value.value)}catch(error){controller.error(error)}},async cancel(){await iterator.return(undefined)}});
}
