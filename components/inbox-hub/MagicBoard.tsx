import React, { useRef } from 'react';
import { ArrowUpRight, CalendarClock, Check, FileStack, FileText, Layers3, Mail, MessageSquare, PenLine, ReceiptText } from 'lucide-react';
import { boardTasks, type BoardTask, type TaskId, colleagueColors, taskSources } from './magicBoardData';
import { OfficeMonitor } from './OfficeMonitor';
import { DocumentSheet } from './DocumentPreview';
import { reviewDeskStyles } from './reviewDeskStyles';

interface Props { active:boolean; selected:number; completed:TaskId[]; onSelect:(index:number)=>void; onReview:(task:BoardTask)=>void; onPreview:(id:TaskId)=>void }
const categories = [
 {label:'Overview',task:null,icon:Layers3},
 {label:'Project replies',task:'reply',icon:Mail},
 {label:'Invoices',task:'invoice',icon:ReceiptText},
 {label:'Contracts & signatures',task:'signature',icon:PenLine},
 {label:'Meetings',task:'meeting',icon:CalendarClock},
 {label:'Bids & proposals',task:'proposal',icon:FileStack},
 {label:'Office requests',task:'office',icon:MessageSquare},
] as const;
export function Colleagues({ names }: { names: string[] }) {
  return <span className="mb-colleagues">{names.map(name => <span key={name} className="mb-colleague" style={{ '--agent': colleagueColors[name] || '#eab466' } as React.CSSProperties} title={name === 'tim' ? 'Tim · Service Hub' : name.charAt(0).toUpperCase() + name.slice(1)}>{name === 'tim' ? <span>T</span> : <img src={`/images/staff/${name}.png`} alt={name.charAt(0).toUpperCase() + name.slice(1)}/>}</span>)}</span>;
}

export function MagicBoard({ active, selected, completed, onSelect, onReview, onPreview }: Props) {
  const tabRefs = useRef<(HTMLButtonElement|null)[]>([]);
  const task = selected > 0 ? boardTasks[selected-1] : null;
  const categoryIndex = Math.max(0,categories.findIndex(item=>item.task===(task?.id || null)));
  const source = task ? taskSources[task.id] : null;
  const done = task ? completed.includes(task.id) : false;
  const selectCategory = (index:number) => {const id=categories[index].task;onSelect(id ? boardTasks.findIndex(item=>item.id===id)+1 : 0);};
  return <section className="mb-board mb-glass rd-board" aria-label="Inbox Hub"><style>{reviewDeskStyles}</style>
    <div className="mb-board-bar"><span><Layers3 size={17}/><strong className="mb-hub-title">Inbox Hub</strong><i/><small>Your construction office.</small></span><span className="rd-preview-label">Sample project requests</span></div>
    <div className="rd-tabs" role="tablist" aria-label="Construction review categories">{categories.map((category,index)=>{const count=category.task&&!completed.includes(category.task)?1:0;return <button key={category.label} ref={el=>{tabRefs.current[index]=el;}} id={`rd-tab-${index}`} role="tab" aria-selected={categoryIndex===index} aria-controls="rd-content" tabIndex={categoryIndex===index?0:-1} onClick={()=>selectCategory(index)} onKeyDown={event=>{let next=index;if(event.key==='ArrowRight')next=(index+1)%categories.length;else if(event.key==='ArrowLeft')next=(index+categories.length-1)%categories.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=categories.length-1;else return;event.preventDefault();selectCategory(next);tabRefs.current[next]?.focus();}}><category.icon size={15}/><span>{category.label}</span>{category.task&&<small aria-label={`${count} pending`}>{count}</small>}</button>;})}</div>
    <div id="rd-content" role="tabpanel" aria-labelledby={`rd-tab-${categoryIndex}`} className="rd-content">
      {!task ? <OfficeMonitor active={active}/> : source && <div className="rd-desk">
        <aside className="rd-request-list" aria-label={`${categories[categoryIndex].label} requests`}><div className="rd-list-heading"><strong>{categories[categoryIndex].label}</strong><span>{done?'0 pending':'1 pending'}</span></div>{done?<div className="rd-list-empty"><Check size={19}/><p>Reviewed in this preview.</p><small>Completed work is in Eli&apos;s Workspace.</small></div>:<button className="rd-request selected" aria-current="true"><span className="rd-request-company">{source.company}</span><strong>{task.id==='invoice'?'$2,450.00':task.id==='meeting'?'Project scope review':task.id==='signature'?'Service agreement / v3':task.id==='proposal'?'Roofing bid invitation':task.id==='office'?'Choose a handoff window':'Revised project timeline'}</strong><small>Oakwood Plaza / {source.reference}</small><span className="rd-request-deadline">{task.deadline}</span></button>}<div className="rd-list-note"><FileText size={14}/><p>Requests and documents only. Track execution in Eli?s Workspace and responses in Follow-through.</p></div></aside>
        <div className="rd-review"><header className="rd-review-heading"><div><span>{source.sender}</span><h2>{source.company}</h2><p>{source.email}</p></div><button className="rd-expand" aria-label="Expand document" onClick={()=>onPreview(task.id)}><ArrowUpRight size={15}/><span>Expand document</span></button></header>
          <div className="rd-facts"><div><span>Project</span><strong>Oakwood Plaza</strong></div><div><span>Reference</span><strong>{source.reference}</strong></div><div><span>Timing</span><strong>{task.deadline}</strong></div></div>
          <div className="rd-document-scroll" tabIndex={0} role="region" aria-label="Selected request document"><DocumentSheet taskId={task.id}/></div>
          <footer className="rd-action-bar"><span>{done?<><Check size={14}/> Reviewed in preview</>:task.id==='meeting'?'Review the invitation and choose your attendance.':task.id==='signature'?'Review the exact agreement before signing.':'Review the source details before approving an action.'}</span><button className={`mb-button ${done?'mb-secondary':'mb-primary'}`} onClick={()=>onReview(task)}>{done?'Review completed details':task.action}<ArrowUpRight size={15}/></button></footer>
        </div>
      </div>}
    </div>
  </section>;
}
