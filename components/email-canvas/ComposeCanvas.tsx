import React, { useRef, useState } from 'react';
import { ArrowUpRight, Check, FileText, Paperclip, Send, X } from 'lucide-react';
import { CanvasModal } from './DocumentViewer';

export interface CanvasDraft { from: string; to: string; cc: string; bcc: string; subject: string; body: string; files: { id:string; name:string; size:string }[] }
export const emptyDraft: CanvasDraft = { from:'business',to:'',cc:'',bcc:'',subject:'',body:'',files:[] };
interface Props { draft:CanvasDraft; onChange:(draft:CanvasDraft)=>void; demo:boolean; accounts:{id:string;email:string}[]; onSent:()=>void }
export function ComposeCanvas({ draft, onChange, demo, accounts, onSent }: Props) {
  const [expanded,setExpanded]=useState(!!draft.cc||!!draft.bcc);
  const [review,setReview]=useState(false);
  const [confirmed,setConfirmed]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  const update=(key:keyof CanvasDraft,value:string)=>onChange({...draft,[key]:value});
  const from=accounts.find(a=>a.id===draft.from)?.email||accounts[0]?.email||'No connected mailbox';
  return <section className="ec-compose-stage" aria-label="Compose email">
    <form className="ec-compose-paper" onSubmit={e=>{e.preventDefault();setConfirmed(false);setReview(true);}}>
      <header className="ec-compose-header">
        <h1>Compose</h1>
        <span className="ec-draft-status"><Check size={14}/>{demo?'Draft kept on this device':'Unsaved local draft'}</span>
      </header>
      <div className="ec-compose-field"><label htmlFor="ec-from">From</label><select id="ec-from" value={draft.from} onChange={e=>update('from',e.target.value)}>{accounts.map(a=><option key={a.id} value={a.id}>{a.email}</option>)}</select></div>
      <div className="ec-compose-field"><label htmlFor="ec-to">To</label><input id="ec-to" type="email" multiple required placeholder="Name or email address" value={draft.to} onChange={e=>update('to',e.target.value)}/><button className="ec-text-button" type="button" onClick={()=>setExpanded(!expanded)} aria-expanded={expanded}>Cc / Bcc</button></div>
      {expanded&&(['cc','bcc'] as const).map(key=><div className="ec-compose-field" key={key}><label htmlFor={`ec-${key}`}>{key==='cc'?'Cc':'Bcc'}</label><input id={`ec-${key}`} type="email" multiple value={draft[key]} onChange={e=>update(key,e.target.value)}/></div>)}
      <div className="ec-compose-field ec-subject-field"><label htmlFor="ec-subject">Subject</label><input id="ec-subject" required placeholder="What is this about?" value={draft.subject} onChange={e=>update('subject',e.target.value)}/></div>
      <textarea aria-label="Message body" className="ec-body-editor" required placeholder="Start your message…" value={draft.body} onChange={e=>update('body',e.target.value)}/>
      {draft.files.length>0&&<div className="ec-draft-files">{draft.files.map(f=><span key={f.id}><FileText size={17}/><span>{f.name}<small>{f.size}</small></span><button type="button" aria-label={`Remove ${f.name}`} onClick={()=>onChange({...draft,files:draft.files.filter(a=>a.id!==f.id)})}><X size={14}/></button></span>)}</div>}
      <div className="ec-compose-bottom"><input hidden ref={input} type="file" multiple aria-label="Attach files" onChange={e=>{const files=Array.from(e.target.files||[]);onChange({...draft,files:[...draft.files,...files.map(f=>({id:crypto.randomUUID(),name:f.name,size:`${Math.max(1,Math.round(f.size/1024))} KB`}))]});e.target.value='';}}/><button className="ec-button ec-secondary" type="button" onClick={()=>input.current?.click()}><Paperclip size={17}/>Attach files</button><span>{demo?'Sample workspace · sending is simulated':'Live sending is not enabled in this new workspace yet'}</span><button className="ec-button ec-primary" type="submit"><Send size={16}/>Review message</button></div>
    </form>
    {review&&<CanvasModal title="Review your message" onClose={()=>setReview(false)}><div className="ec-send-review"><dl><dt>From</dt><dd>{from}</dd><dt>To</dt><dd>{draft.to}</dd>{draft.cc&&<><dt>Cc</dt><dd>{draft.cc}</dd></>}{draft.bcc&&<><dt>Bcc</dt><dd>{draft.bcc}</dd></>}<dt>Subject</dt><dd>{draft.subject}</dd></dl><p className="ec-review-body">{draft.body}</p>{draft.files.length>0&&<div className="ec-review-attachments"><Paperclip size={15}/>{draft.files.map(f=>f.name).join(', ')}</div>}<p className="ec-review-note">{demo?'This is a sample send. No email or attachment will leave Aspire.':'This workspace is currently read-only. Draft and send integration will be connected separately.'}</p>{demo&&<><label className="ec-confirm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I checked the recipients and attachments.</label><button className="ec-button ec-primary" disabled={!confirmed} onClick={()=>{setReview(false);onSent();}}>Simulate send<ArrowUpRight size={15}/></button></>}</div></CanvasModal>}
  </section>;
}
