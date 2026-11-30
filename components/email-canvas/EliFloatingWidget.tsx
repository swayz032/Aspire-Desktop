import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Mic, Sparkles, X } from 'lucide-react';
import type { CanvasMail } from './mailModel';
interface Props { mail:CanvasMail|null; open:boolean; onOpen:(open:boolean)=>void; onDraft:()=>void; demo:boolean }
export function EliFloatingWidget({ mail,open,onOpen,onDraft,demo }: Props) {
  const [question,setQuestion]=useState('');
  const [answer,setAnswer]=useState('');
  const [micStatus,setMicStatus]=useState('');
  const panel=useRef<HTMLElement>(null);
  useEffect(()=>{setAnswer('');setQuestion('');},[mail?.id]);
  useEffect(()=>{if(!open)return;panel.current?.focus();},[open]);
  const ask=(kind:string)=>{
    if(!demo){setAnswer('Live Eli is not connected in this new workspace yet. You can read the mailbox here and use your existing connected Eli workspace for agent actions.');return;}
    if(!mail){setAnswer('Open an email and I can show a grounded summary, help prepare a reply, or preview a handoff to the right colleague.');return;}
    if(kind==='draft'){onDraft();setAnswer(`I prepared an editable sample reply to ${mail.sender}. Review its wording, recipients and attachments in Compose.`);return;}
    if(kind==='team'){setAnswer(`Suggested handoff: ${mail.attachments.some(a=>a.kind==='invoice')?'Finn can review the amount and financial context':mail.attachments.some(a=>a.kind==='bid'||a.kind==='plan')?'Tim can review scope and specifications':mail.action==='Meeting invitation'?'Nora can check the meeting context':'Ava can coordinate the project context'}. Eli would bring the reply back here. No agent has been contacted in this preview.`);return;}
    setAnswer(`From ${mail.sender} at ${mail.company}: ${mail.subject}\n\n${mail.body.split('\n\n').slice(1,3).join('\n\n')}\n\nThis preview uses the message text; no live agent action was executed.`);
  };
  return <div className="ec-eli-widget">{open&&<section ref={panel} tabIndex={-1} className="ec-eli-conversation" aria-label="Talk to Eli" onKeyDown={e=>{if(e.key==='Escape')onOpen(false);}}><div className="ec-eli-heading"><Sparkles size={18}/><div><strong>Eli</strong><span>Your inbox colleague</span></div><button className="ec-icon-button" aria-label="Close Eli" onClick={()=>onOpen(false)}><X size={18}/></button></div><p>{mail?`With you on ${mail.company}.`:'A little help, right where you work.'}</p><div className="ec-eli-options"><button onClick={()=>ask('summary')}>Summarize this</button><button onClick={()=>ask('draft')}>Prepare a reply</button><button onClick={()=>ask('team')}>Bring in a colleague</button></div>{answer&&<p className="ec-eli-answer" role="status">{answer}</p>}<form onSubmit={e=>{e.preventDefault();ask('summary');setQuestion('');}}><input aria-label="Message Eli" value={question} onChange={e=>setQuestion(e.target.value)} placeholder={demo?'Try a sample summary…':'Live Eli not connected'} disabled={!demo}/><button type="button" aria-label="Voice availability" onClick={()=>setMicStatus('Live voice will use Aspire\u2019s existing connected Eli integration. Voice is not active in this layout preview.')}><Mic size={17}/></button><button type="submit" aria-label="Ask Eli" disabled={!demo||!question.trim()}><ArrowUpRight size={19}/></button></form>{micStatus&&<small role="status">{micStatus}</small>}<small>{demo?'Interactive preview · no live agent actions':'Read-only email workspace'}</small></section>}
    <button
      className="ec-eli-launcher"
      aria-label={open ? 'Minimize Eli' : 'Talk to Eli'}
      title={open ? 'Minimize Eli' : 'Talk to Eli'}
      aria-expanded={open}
      onClick={() => onOpen(!open)}
    >
      <span>Talk to Eli</span>
      <img src="/images/staff/eli.png" alt="" width={56} height={56}/>
    </button>
  </div>;
}
