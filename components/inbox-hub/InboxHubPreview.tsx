import React, { useEffect, useRef, useState } from 'react';
import { Check, CircleHelp, Pause, Play, ShieldCheck, X } from 'lucide-react';
import { MagicBoard, Colleagues } from './MagicBoard';
import { boardTasks, type BoardTask, type TaskId } from './magicBoardData';
import { magicBoardStyles } from './magicBoardStyles';
import { businessPreviewStyles } from './businessPreviewStyles';
import { readabilityStyles } from './readabilityStyles';
import { eliPresenceStyles } from './eliPresenceStyles';
import { EliWorkspace } from './EliWorkspace';
import { FollowThrough } from './FollowThrough';
import { InboxHubNavigation, type InboxHubLinks } from './InboxHubNavigation';
import { RotatingInboxWorkspace, inboxViews, viewIndex } from './RotatingInboxWorkspace';
import { inboxNavigationStyles } from './inboxNavigationStyles';
import { DocumentPreview } from './DocumentPreview';
import { EliVoicePad, EliTalkButton } from './EliMemoPad';

/** Owner-controlled, sample-data design preview. Never executes business actions. */
export default function InboxHubPreview(links: InboxHubLinks) {
  const [turn, setTurn] = useState(0);
  const [selected, setSelected] = useState(0);
  const [completed, setCompleted] = useState<TaskId[]>([]);
  const [finished, setFinished] = useState<TaskId[]>([]);
  const [returned, setReturned] = useState<TaskId[]>([]);
  const [review, setReview] = useState<BoardTask | null>(null);
  const [notice, setNotice] = useState('');
  const [playing, setPlaying] = useState(true);
  const [reviewed, setReviewed] = useState(false);
  const [officeChoice, setOfficeChoice] = useState('');
  const [meetingChoice, setMeetingChoice] = useState('');
  const [draftText, setDraftText] = useState('');
  const [documentId, setDocumentId] = useState<TaskId | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const task = selected > 0 ? boardTasks[selected - 1] : null;
  const modalOpen = !!review || !!documentId;
  const screenActive = viewIndex(turn) === 0;

  useEffect(() => {
    if (!modalOpen) return;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setReview(null); setDocumentId(null); }
      if (event.key !== 'Tab') return;
      const elements = Array.from(document.querySelectorAll<HTMLElement>('.mb-modal button:not(:disabled), .mb-modal input, .mb-modal textarea'));
      const first = elements[0]; const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', handleKey);
    return () => { document.body.style.overflow = oldOverflow; document.removeEventListener('keydown', handleKey); restoreFocusRef.current?.focus(); };
  }, [modalOpen]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { if (media.matches) { videoRef.current?.pause(); setPlaying(false); } };
    update(); media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const rememberFocus = () => { restoreFocusRef.current = document.activeElement as HTMLElement; };
  const chooseView = (index: number) => {
    setTurn(current => {
      const forward = viewIndex(index - viewIndex(current));
      return current + (forward > 1 ? forward - inboxViews.length : forward);
    });
  };
  const openDocument = (id: TaskId) => { rememberFocus(); setDocumentId(id); };
  const openReview = (next: BoardTask) => { rememberFocus(); setDocumentId(null); setReviewed(false); setOfficeChoice(''); setMeetingChoice(''); setDraftText(next.review.find(field => field.label === 'Draft')?.value || ''); setReview(next); };
  const start = () => { chooseView(0); const index = boardTasks.findIndex(item => !completed.includes(item.id)); setSelected(index === -1 ? 1 : index + 1); };
  const completePreview = () => {
    if (!review || !reviewed || (review.id === 'office' && !officeChoice) || (review.id === 'meeting' && !meetingChoice)) return;
    setFinished(old => old.includes(review.id) ? old : [...old, review.id]);
    setReturned(old => old.filter(id => id !== review.id));
    setCompleted(old => old.includes(review.id) ? old : [...old, review.id]); setReview(null);
    setNotice('Task completed in the preview. No email, payment, signature, or business change was executed.');
  };
  const receiveResponse = (id: TaskId) => {
    setCompleted(old => old.filter(item => item !== id));
    setReturned(old => old.includes(id) ? old : [...old, id]);
    setNotice('Sample response received. The linked case is back in Eli’s Workspace under Need you. No live message was received.');
  };
  const togglePlayback = () => { if (playing) videoRef.current?.pause(); else videoRef.current?.play().catch(() => setNotice('Animation playback is unavailable.')); setPlaying(!playing); };

  return <main className="mb-app ih-app">
    <style>{magicBoardStyles + businessPreviewStyles + readabilityStyles + eliPresenceStyles + inboxNavigationStyles}</style>
    <InboxHubNavigation {...links}/>
    <div className="mb-page">
      <div className="mb-content">
        <div className="mb-layout">
          <RotatingInboxWorkspace turn={turn} onChange={chooseView} faces={[
            <MagicBoard key="screen" selected={selected} completed={completed} onSelect={setSelected} onReview={openReview} onPreview={openDocument} active={screenActive}/>,
            <EliWorkspace key="workspace" completed={completed} finished={finished} returned={returned} onPreview={openDocument}/>,
            <FollowThrough key="follow-through" completed={completed} returned={returned} onPreview={openDocument} onResponse={receiveResponse}/>,
          ]}/>
        <aside className="mb-eli-rail" aria-label="Eli inbox assistant">
          <section className="mb-eli-panel eli-presence-card" aria-label="Meet Eli">
            <div className="eli-presence-heading"><div><span>Your inbox colleague</span><h2>Eli<span>.</span></h2></div><button className="mb-icon" aria-label={playing ? 'Pause Eli animation' : 'Play Eli animation'} onClick={togglePlayback}>{playing ? <Pause size={14}/> : <Play size={14}/>}</button></div>
            <div className="mb-eli-orb-stage eli-presence-orb"><video ref={videoRef} src="/eli-orb.mp4" autoPlay muted playsInline loop aria-label="Eli animated amber blob"/><div className="mb-static-orb">Eli</div></div>
            <div className="eli-presence-action"><EliTalkButton onStart={start} onReview={screenActive && task ? () => openReview(task) : undefined} taskLabel={screenActive ? task?.label : undefined}/><p>Ask a question or hand off an inbox task.</p></div>
          </section>
          <EliVoicePad/>
        </aside></div>
      </div>
    </div>

    {documentId && <DocumentPreview taskId={documentId} onClose={() => setDocumentId(null)} onReview={() => openReview(boardTasks.find(item => item.id === documentId)!)}/> }
    {review && <div className="mb-modal-backdrop" onClick={() => setReview(null)}><section className="mb-modal mb-review-modal" role="dialog" aria-modal="true" aria-labelledby="mb-review-title" onClick={event => event.stopPropagation()}><div className="mb-modal-top"><span className="mb-eyebrow">INBOX HUB / REVIEW</span><button autoFocus className="mb-icon" aria-label="Close task review" onClick={() => setReview(null)}><X size={18}/></button></div><h2 id="mb-review-title">{review.action}</h2><div className="mb-review-agents"><Colleagues names={review.agents}/><span>{review.handoff}</span></div><div className="mb-review-fields">{review.review.map(field => <div key={field.label}><label htmlFor={field.label === 'Draft' ? 'mb-draft-editor' : undefined}>{field.label}</label>{field.label === 'Draft' ? <textarea id="mb-draft-editor" value={draftText} onChange={event => setDraftText(event.target.value)} rows={8}/> : <p>{field.value}</p>}</div>)}</div>{review.id === 'office' && <fieldset className="mb-decision-options"><legend>Choose a sample review window</legend>{['Morning review','Afternoon review'].map(choice => <label key={choice}><input type="radio" name="office-window" value={choice} checked={officeChoice === choice} onChange={() => setOfficeChoice(choice)}/>{choice}</label>)}</fieldset>}{review.id === 'meeting' && <fieldset className="mb-decision-options"><legend>Choose an attendance response</legend>{['Accept','Tentative','Decline'].map(choice => <label key={choice}><input type="radio" name="meeting-response" value={choice} checked={meetingChoice === choice} onChange={() => setMeetingChoice(choice)}/>{choice}</label>)}</fieldset>}<div className="mb-review-disclaimer"><ShieldCheck size={18}/><span><strong>Interactive preview only.</strong> {review.id === 'signature' ? 'No signing service opens and no signature is collected.' : review.id === 'invoice' ? 'No payment is authorized or money moved.' : 'No message or document is sent.'} The button below simulates the completed state.</span></div>{completed.includes(review.id) ? <div className="mb-review-already-done"><Check size={16}/> Completed in this preview session</div> : <label className="mb-review-check"><input type="checkbox" checked={reviewed} onChange={event => setReviewed(event.target.checked)}/>I reviewed the sample details.</label>}<div className="mb-modal-actions"><button className="mb-button mb-secondary" onClick={() => setReview(null)}>Back to board</button>{!completed.includes(review.id) && <button className="mb-button mb-primary" disabled={!reviewed || (review.id === 'office' && !officeChoice) || (review.id === 'meeting' && !meetingChoice) || (review.id === 'reply' && !draftText.trim())} onClick={completePreview}>{review.confirm}<Check size={14}/></button>}</div></section></div>}
    {notice && <div className="mb-toast" role="status"><CircleHelp size={16}/><span>{notice}</span><button className="mb-icon" aria-label="Dismiss notice" onClick={() => setNotice('')}><X size={15}/></button></div>}
  </main>;
}



