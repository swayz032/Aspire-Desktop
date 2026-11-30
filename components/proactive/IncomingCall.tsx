import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Mic, MicOff, Phone, PhoneOff } from 'lucide-react';
import { CallMicrophone } from './CallMicrophone';
import { incomingCallStyles } from './incomingCallStyles';

type IncomingCallProps = {
  name: string;
  role: string;
  portrait: string;
  ringtone?: boolean;
  onAccept: () => void;
  onDecline: () => void;
  activeCall?: {
    status: string;
    connected: boolean;
    muted: boolean;
    onMute?: () => void;
    onEnd: () => void;
    getMicLevel?: () => number;
  };
};

// Chassis geometry adapted from Lightswind UI (MIT), Iphone16Pro, 433 × 882.
// https://lightswind.com/components/iphone16-pro.md
function PhoneChassis() {
  const titanium = useId();
  return <svg className="ap-call-chassis" viewBox="0 0 433 882" fill="none" aria-hidden="true">
    <defs><linearGradient id={titanium} x1="0" x2="433" y1="0" y2="882" gradientUnits="userSpaceOnUse">
      <stop stopColor="#929ca5"/><stop offset=".23" stopColor="#424953"/>
      <stop offset=".55" stopColor="#666e76"/><stop offset="1" stopColor="#262c33"/>
    </linearGradient></defs>
    <g fill="#6b717a">
      <rect x="0" y="165" width="9" height="32" rx="3"/>
      <rect x="0" y="215" width="9" height="60" rx="3"/>
      <rect x="0" y="290" width="9" height="60" rx="3"/>
      <rect x="424" y="225" width="9" height="96" rx="3"/>
      <rect x="424" y="635" width="9" height="68" rx="3"/>
    </g>
    <rect x="4" y="3" width="425" height="876" rx="68" fill={`url(#${titanium})`} stroke="#88919b" strokeWidth="1.5"/>
    <rect x="9" y="8" width="415" height="866" rx="63" fill="#13171c" stroke="#12161a" strokeWidth="2"/>
    <rect x="13" y="13" width="407" height="856" rx="58" fill="#050608" stroke="#535c63" strokeWidth="1"/>
  </svg>;
}

export function IncomingCall({ name, role, portrait, ringtone = true, onAccept, onDecline, activeCall }: IncomingCallProps) {
  const nameId = useId();
  const statusId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const endButton = useRef<HTMLButtonElement>(null);
  const ringing = ringtone && !activeCall;
  const connected = activeCall?.connected ?? false;

  useEffect(() => {
    if (!connected) return;
    const startedAt = Date.now();
    setElapsed(0);
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [connected]);

  useEffect(() => {
    if (activeCall) endButton.current?.focus();
  }, [Boolean(activeCall)]);

  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  useEffect(() => {
    if (!ringing || typeof Audio === 'undefined') return;
    const chime = new Audio('/audio/proactive-call-chime.mp3?v=3');
    audio.current = chime;
    chime.loop = true;
    chime.volume = .92;
    void chime.play().catch(() => {});
    return () => {
      audio.current = null;
      chime.pause();
    };
  }, [ringing]);

  function handleAction(action: () => void) {
    audio.current?.pause();
    action();
  }

  if (typeof document === 'undefined') return null;
  return createPortal(<dialog className="ap-call-dock" ref={dialog} aria-labelledby={nameId} aria-describedby={statusId}
    onCancel={event => {
      event.preventDefault();
      if (activeCall) activeCall.onEnd();
      else handleAction(onDecline);
    }}>
    <style>{incomingCallStyles}</style>
    <div className="ap-call-phone" data-phase={activeCall ? 'active' : 'ringing'}>
      <PhoneChassis/>
      <div className="ap-call-screen">
        <img className="ap-call-portrait" src={portrait} alt="" draggable={false}/>
        <div className="ap-call-scrim" aria-hidden="true"/>
        <p className="ap-call-status" id={statusId} role="status"><span aria-hidden="true"/>{activeCall?.status ?? 'Incoming call'}</p>
        <div className="ap-call-details">
          <div className="ap-call-identity">
            <h2 id={nameId}>{name}</h2>
            <p className="ap-call-role">{role}</p>
            {connected && <span className="ap-call-duration" aria-label="Call duration">{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}</span>}
          </div>
          {activeCall?.getMicLevel && connected && <CallMicrophone getLevel={activeCall.getMicLevel} muted={activeCall.muted}/>}
          {activeCall ? <div className="ap-call-actions ap-call-active-actions">
            {activeCall.onMute && <button type="button" className="ap-call-mute" aria-label={activeCall.muted ? 'Unmute microphone' : 'Mute microphone'} aria-pressed={activeCall.muted} onClick={activeCall.onMute}>
              <span>{activeCall.muted ? <MicOff size={22}/> : <Mic size={22}/>}</span>{activeCall.muted ? 'Unmute' : 'Mute'}
            </button>}
            <button type="button" ref={endButton} className="ap-call-end" onClick={activeCall.onEnd}><span><PhoneOff size={25}/></span>End Call</button>
          </div> :
          <div className="ap-call-actions">
            <button className="ap-call-decline" type="button" onClick={() => handleAction(onDecline)}><span><PhoneOff size={22}/></span>Decline</button>
            <button className="ap-call-accept" type="button" autoFocus onClick={() => handleAction(onAccept)}><span><Phone size={22}/></span>Accept</button>
          </div>
          }
        </div>
        <div className="ap-call-bottom" aria-hidden="true"/>
      </div>
    </div>
  </dialog>, document.body);
}
