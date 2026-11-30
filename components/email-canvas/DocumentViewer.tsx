import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Download, FileText, X } from 'lucide-react';
import { DocumentArtwork } from './MailPrimitives';
import type { CanvasMail, CanvasAttachment } from './mailModel';

export function CanvasModal({ title, onClose, children, wide=false }: { title:string; onClose:()=>void; children:React.ReactNode; wide?:boolean }) {
  const ref=useRef<HTMLDialogElement>(null);
  const closeRef=useRef(onClose); closeRef.current=onClose;
  useEffect(()=>{const d=ref.current,previous=document.activeElement as HTMLElement|null;d?.showModal();const overflow=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{d?.close();document.body.style.overflow=overflow;previous?.focus();};},[]);
  return <dialog className={`ec-dialog ${wide?'ec-dialog-wide':''}`} ref={ref} onCancel={e=>{e.preventDefault();closeRef.current();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}} aria-label={title}><div className="ec-dialog-heading"><h2>{title}</h2><button className="ec-icon-button" autoFocus aria-label="Close dialog" onClick={onClose}><X size={20}/></button></div>{children}</dialog>;
}

interface PdfPage { getViewport:(opts:{scale:number})=>{width:number;height:number}; render:(opts:{canvasContext:CanvasRenderingContext2D;viewport:{width:number;height:number}})=>{promise:Promise<void>} }
interface PdfDoc { numPages:number; getPage:(n:number)=>Promise<PdfPage>; destroy:()=>Promise<void> }
interface PdfJs { GlobalWorkerOptions:{workerSrc:string}; getDocument:(opts:{url:string})=>{promise:Promise<PdfDoc>;destroy:()=>Promise<void>} }
export function PdfCanvas({ url, firstPageOnly = false }: {url:string; firstPageOnly?:boolean}) {
  const host=useRef<HTMLDivElement>(null);
  const [status,setStatus]=useState(firstPageOnly ? 'Loading preview…' : 'Loading original PDF…');
  useEffect(()=>{let cancelled=false;let doc:PdfDoc|undefined;let task:ReturnType<PdfJs['getDocument']>|undefined;const element=host.current;
    (async()=>{
      // Same runtime loader as PdfBlobCanvasPreview; keeps PDF.js out of Metro's static import transform.
      const load=new Function('u','return import(u)') as (u:string)=>Promise<PdfJs>;
      const pdf=await load('/vendor/pdfjs/pdf.min.mjs');
      if(cancelled)return;pdf.GlobalWorkerOptions.workerSrc='/vendor/pdfjs/pdf.worker.min.mjs';
      task=pdf.getDocument({url});doc=await task.promise;
      if(cancelled)return;
      const pageCount = firstPageOnly ? 1 : doc.numPages;
      for(let i=1;i<=pageCount;i++){const page=await doc.getPage(i);if(cancelled)return;const viewport=page.getViewport({scale:firstPageOnly ? .9 : 1.3});const canvas=document.createElement('canvas');canvas.width=viewport.width;canvas.height=viewport.height;canvas.setAttribute('aria-label',`PDF page ${i}`);canvas.setAttribute('role','img');const context=canvas.getContext('2d');if(context){await page.render({canvasContext:context,viewport}).promise;if(!cancelled)element?.appendChild(canvas);}}
      if(!cancelled)setStatus('');
    })().catch(()=>{if(!cancelled)setStatus(firstPageOnly ? 'PDF preview unavailable' : 'This PDF could not be rendered. Use Download to open the original file.');});
    return()=>{cancelled=true;element?.replaceChildren();if(task)task.destroy().catch(()=>{});else doc?.destroy().catch(()=>{});};
  },[url,firstPageOnly]);
  return <div className="ec-pdf-renderer">{status&&<p role="status">{status}</p>}<div ref={host}/></div>;
}
export function DocumentViewer({ mail, attachment:a, onClose, onSource, demo, sourceLabel = 'Source email', originalByDefault = !demo }: { mail:CanvasMail; attachment:CanvasAttachment; onClose:()=>void; onSource:()=>void; demo:boolean; sourceLabel?:string; originalByDefault?:boolean }) {
  const [original,setOriginal]=useState(originalByDefault);
  let preview = <DocumentArtwork large mail={mail} attachment={a}/>;
  if (!demo && !a.url) preview = <p>Open the source email to see where this file was shared.</p>;
  else if (original && a.kind !== 'photo') preview = a.url ? <PdfCanvas url={a.url}/> : <p>File preview unavailable.</p>;
  return <CanvasModal wide title={a.name} onClose={onClose}><div className="ec-document-toolbar"><span><FileText size={16}/>{mail.company} · {a.size}</span><div>{demo&&a.kind!=='photo'&&<button className="ec-text-button" onClick={()=>setOriginal(!original)}>{original?'Designed preview':'Original PDF'}</button>}{a.url&&<a className="ec-text-button" href={a.url} download={a.name}><Download size={15}/>Download</a>}<button className="ec-button ec-secondary" onClick={onSource}>{sourceLabel}<ArrowUpRight size={14}/></button></div></div><div className="ec-document-stage">{preview}</div></CanvasModal>;
}
