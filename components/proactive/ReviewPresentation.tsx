import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, AudioLines, CircleCheck, X } from 'lucide-react';
import { IncomingCall } from './IncomingCall';
import { FINN_REVIEW_STEPS, type FinnFinanceBriefing, type FinnFinanceFinding } from '@/lib/proactive/financeAnalysis';
import type { ReviewAction, ReviewState } from '@/lib/proactive/review';
import { reviewTab } from './useReviewWorkflow';

const styles = `
.aspire-review-status{display:flex;align-items:center;gap:10px;margin:8px 0 12px;padding:10px 12px;border:1px solid #ffffff1a;border-radius:10px;color:#e3eaf3;background:#101820;font:13px/1.45 system-ui}
.aspire-review-status svg{flex:none;color:#7eaff5}
.aspire-review-status small{display:block;color:#a9b9cc}
.aspire-review-status button{margin-left:auto}
.aspire-review-dialog{width:min(640px,calc(100vw - 24px));max-height:calc(100dvh - 28px);overflow:auto;padding:0;color:#f5f7fb;background:#10161e;border:1px solid #394653;border-radius:18px;box-shadow:0 28px 90px #0009;font:14px/1.55 system-ui}
.aspire-review-dialog::backdrop{background:#0006}
.aspire-review-dialog header{position:sticky;top:0;z-index:1;padding:20px 24px 15px;background:#10161e;border-bottom:1px solid #ffffff18}
.aspire-review-dialog h2{margin:2px 35px 0 0;font-size:clamp(22px,5vw,29px);line-height:1.15;letter-spacing:-.025em}
.aspire-review-dialog .review-label{color:#a6b7c9;font-size:13px}
.aspire-review-dialog .review-close{position:absolute;top:20px;right:20px;padding:5px;background:none;border:0;color:inherit;cursor:pointer}
.aspire-review-dialog .review-content{padding:4px 24px 24px}
.aspire-review-dialog .review-finding{margin-top:12px;padding:14px 16px;border:1px solid #ffffff19;border-radius:12px;background:#171f29}
.aspire-review-dialog h3{margin:0;font-size:17px}
.aspire-review-dialog p{margin:9px 0;color:#d5dfe9}
.aspire-review-dialog dl{display:flex;flex-wrap:wrap;gap:8px 16px;margin:10px 0}
.aspire-review-dialog dt{color:#b7c6d6;font-size:12px}
.aspire-review-dialog dd{margin:0;font-weight:650}
.aspire-review-dialog dd small{margin-left:5px;font-weight:400;color:#c0cddd}
.aspire-review-dialog .review-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:12px}
.aspire-review-button{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:6px 11px;border:1px solid #5b8ed052;border-radius:8px;color:#e8f2ff;background:#1b3050;text-decoration:none;font:600 13px/1.4 system-ui;cursor:pointer}
.aspire-review-button:focus-visible,.review-close:focus-visible{outline:2px solid #94c3ff;outline-offset:3px}
`;

export function ReviewWorkspaceStatus({ state, onOpen }: { state: ReviewState; onOpen: () => void }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (state.task.status !== 'analyzing') return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [state.task.status]);
  const analyzing = state.task.status === 'analyzing';
  const remaining = Math.ceil((state.task.dueAt - now) / 1000);
  const step = remaining > 20 ? 0 : remaining > 10 ? 1 : 2;
  const lastUpdate = state.log.at(-1)?.message;
  return <div className="aspire-review-status" role={analyzing ? 'status' : undefined}>
    <style>{styles}</style>
    {analyzing ? <AudioLines size={17} aria-hidden/> : <CircleCheck size={17} aria-hidden/>}
    <div>
      <strong>{analyzing ? 'Finn is reviewing your finances' : 'Finn’s finance briefing is ready'}</strong>
      <small>{analyzing ? FINN_REVIEW_STEPS[step] : state.call.status === 'notified' ? lastUpdate : 'Sample data'}</small>
    </div>
    {!analyzing && <button className="aspire-review-button" type="button" onClick={onOpen}>View briefing</button>}
  </div>;
}

export function financeVoiceContext(briefing: FinnFinanceBriefing) {
  const findings = briefing.findings.map(finding =>
    `${finding.title}. ${finding.problem} Recommended next step: ${finding.recommendation} Evidence: ${finding.evidence.map(item => `${item.label} ${item.value} (${item.status})`).join('; ')}.`);
  return [
    'The owner is reviewing a fictional Aspire Finance Hub sample. Describe all figures as simulated and treat projections and missing sources explicitly.',
    'Explain what you found, why it matters, and guide the owner to the matching Finance Hub story. Ask whether they want help preparing a next step. Never represent sample findings as real or claim an action ran.',
    briefing.summary, ...findings,
  ].join(' ');
}

function BriefingDialog({ briefing, onClose, onFinding, onVoice, voiceActive, voiceStatus, voiceError }: {
  briefing: FinnFinanceBriefing;
  onClose: () => void;
  onFinding: (finding: FinnFinanceFinding) => void;
  onVoice?: () => void;
  voiceActive?: boolean;
  voiceStatus?: string;
  voiceError?: string | null;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement;
    element?.showModal();
    return () => { element?.close(); if (previous instanceof HTMLElement && previous.isConnected) previous.focus(); };
  }, []);
  return createPortal(
    <dialog className="aspire-review-dialog" ref={dialog} aria-labelledby="aspire-finn-briefing-title" onCancel={event => { event.preventDefault(); onClose(); }}>
      <style>{styles}</style>
      <header>
        <span className="review-label">Finn · Sample finance review</span>
        <h2 id="aspire-finn-briefing-title">{briefing.title}</h2>
        <button type="button" className="review-close" aria-label="Close briefing" onClick={onClose} autoFocus><X size={22}/></button>
      </header>
      <div className="review-content">
        {onVoice && <div className="review-actions">
          <button className="aspire-review-button" type="button" onClick={onVoice}>
            <AudioLines size={16}/> {voiceActive ? 'End Finn voice' : 'Talk with Finn'}
          </button>
          {voiceError ? <span role="alert">{voiceError}</span> : voiceActive && voiceStatus && <span role="status">
            {voiceStatus === 'listening' ? 'Finn is listening' : voiceStatus === 'speaking' ? 'Finn is speaking' : 'Finn voice session in progress'}
          </span>}
        </div>}
        <p>{briefing.summary}</p>
        {briefing.findings.map(finding => <article className="review-finding" key={finding.id}>
          <h3>{finding.title}</h3>
          <p>{finding.problem}</p>
          <dl>{finding.evidence.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}<small>{item.status}</small></dd></div>)}</dl>
          <p>{finding.recommendation}</p>
          <button className="aspire-review-button" type="button" onClick={() => onFinding(finding)}>
            {finding.storyId ? 'Open Finance story' : 'Open connections'} <ArrowUpRight size={15}/>
          </button>
        </article>)}
      </div>
    </dialog>, document.body);
}

export function ReviewPresentation({ state, canRing, ringingAudio, open, onClose, onAction, onFinding, onVoice, onEndVoice, onMute, getMicLevel, voiceActive, voiceStatus, voiceError, acceptVoice }: {
  state: ReviewState | null;
  canRing: boolean;
  ringingAudio: boolean;
  open: boolean;
  onClose: () => void;
  onAction: (action: ReviewAction) => void;
  onFinding: (finding: FinnFinanceFinding) => void;
  onVoice?: () => void;
  onEndVoice?: () => void;
  onMute?: (muted: boolean) => void;
  getMicLevel?: () => number;
  voiceActive?: boolean;
  voiceStatus?: string;
  voiceError?: string | null;
  acceptVoice?: boolean;
}) {
  const [inCall, setInCall] = useState(false);
  const [muted, setMuted] = useState(false);
  if (state?.task.status !== 'ready') return null;
  const showCall = canRing && !open && state.call.status === 'ringing' && state.call.ownerTab === reviewTab;
  const connected = !acceptVoice || (Boolean(voiceActive) && (voiceStatus === 'listening' || voiceStatus === 'speaking'));
  const status = voiceError || voiceStatus === 'error' ? 'Could not connect'
    : connected ? (voiceStatus === 'speaking' ? 'Finn is speaking' : acceptVoice ? 'Finn is listening' : 'Connected')
    : 'Connecting…';
  const endCall = () => {
    setInCall(false);
    if (acceptVoice) onEndVoice?.();
    onAction('complete');
  };
  return <>
    {(showCall || inCall) && <IncomingCall name="Finn" role="Finance specialist" portrait="/images/staff/finn.png"
      ringtone={ringingAudio}
      onAccept={() => {
        setMuted(false);
        setInCall(true);
        onAction('accept');
        if (acceptVoice) onVoice?.();
      }}
      onDecline={() => onAction('decline')}
      activeCall={inCall ? {
        status, connected, muted, onEnd: endCall, getMicLevel: acceptVoice ? getMicLevel : undefined,
        onMute: acceptVoice && onMute ? () => { setMuted(!muted); onMute(!muted); } : undefined,
      } : undefined}/>}
    {open && <BriefingDialog briefing={state.task.briefing} onClose={onClose} onFinding={onFinding}
      onVoice={onVoice} voiceActive={voiceActive} voiceStatus={voiceStatus} voiceError={voiceError}/>}
  </>;
}
