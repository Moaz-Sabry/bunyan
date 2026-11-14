let printing=false;

/** Wait for local fonts and document images before invoking the browser PDF dialog. */
export async function printReport(title='بُنيان - أعمال برج العاصمة'){
 if(printing)return;
 printing=true;
 const previousTitle=document.title;
 document.title=title;
 const restore=()=>{document.title=previousTitle;printing=false;window.removeEventListener('afterprint',restore)};
 window.addEventListener('afterprint',restore);
 try{
  await document.fonts.ready;
  const root=document.querySelector('.statement-overlay')||document.querySelector('.owner-entry-dialog[open]')||document;
  const images=Array.from(root.querySelectorAll<HTMLImageElement>('img'));
  images.forEach(img=>{img.loading='eager'});
  await Promise.race([Promise.all(images.map(img=>img.decode().catch(()=>undefined))),new Promise(resolve=>setTimeout(resolve,4000))]);
  window.print();
 }catch{restore()}
}
