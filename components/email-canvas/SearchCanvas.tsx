import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { motion } from 'motion/react';
import { MailRow, EmptyState } from './MailPrimitives';
import { filterMail, type CanvasMail } from './mailModel';

export function ConversationSearchBar({ query, onQuery, inputLabel, placeholder, submitLabel }: {
  query: string;
  onQuery: (query: string) => void;
  inputLabel: string;
  placeholder: string;
  submitLabel: string;
}) {
  const [input, setInput] = useState(query);
  const orb = useRef<HTMLVideoElement>(null);
  const showOrb = !query;

  useEffect(() => {
    const video = orb.current;
    if (!showOrb || !video) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncPlayback = () => {
      if (preference.matches) video.pause();
      else void video.play().catch(() => {});
    };
    syncPlayback();
    preference.addEventListener('change', syncPlayback);
    return () => preference.removeEventListener('change', syncPlayback);
  }, [showOrb]);
  return <motion.div layout="position" className="ec-search-stage">
    <div className="ec-search-heading">
      {showOrb && <span className="ec-search-eli-orb" aria-hidden="true"><video ref={orb} src="/eli-orb.mp4" muted loop playsInline preload="auto"/></span>}
      <h1>Find the conversation.</h1>
    </div>
    <form className="ec-search-input" onSubmit={event => { event.preventDefault(); onQuery(input.trim()); }}>
      <Search size={21}/>
      <input aria-label={inputLabel} placeholder={placeholder} value={input} onChange={event => setInput(event.target.value)}/>
      {input && <button type="button" aria-label="Clear search" onClick={() => { setInput(''); onQuery(''); }}><X size={17}/></button>}
      <button className="ec-search-go" type="submit" aria-label={submitLabel}><ArrowRight size={21}/></button>
    </form>
  </motion.div>;
}

export function SearchCanvas({ rows, onOpen, query, onQuery }: { rows: CanvasMail[]; onOpen: (m: CanvasMail)=>void; query: string; onQuery: (q:string)=>void }) {
  const [type,setType]=useState('All mail');
  // Rows are already account/folder scoped; never expand that scope during search.
  const results=rows.filter(m=>filterMail([m],{account:'all',folder:m.folder,query}).length>0).filter(m=>type!=='With attachments'||m.attachments.length>0);
  return <section className={`ec-search-canvas ${query?'has-query':''}`} aria-label="Search email">
    <ConversationSearchBar query={query} onQuery={onQuery} inputLabel="Search correspondence" placeholder="Search company, project or document…" submitLabel="Search emails"/>
    {query&&<motion.div initial={{opacity:0}} animate={{opacity:1}} className="ec-search-results"><div className="ec-list-heading"><h2>{results.length} result{results.length!==1?'s':''}</h2><div className="ec-segmented">{['All mail','With attachments'].map(t=><button key={t} aria-pressed={type===t} onClick={()=>setType(t)}>{t}</button>)}</div></div>{results.length?results.map(m=><MailRow key={m.id} mail={m} onOpen={onOpen}/>):<EmptyState title="Nothing matches yet">Try a company name, project or part of a filename. Your selected mailbox and folder still apply.</EmptyState>}</motion.div>}
  </section>;
}
