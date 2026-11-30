import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Mic, Square, Trash2, X } from 'lucide-react';
import { voicePadStyles } from './voicePadStyles';

interface Memo { id: string; text: string; audio?: string; intent: string; created: string }

const storageKey = 'aspire.inbox.memo-preview.v1';

export function EliVoicePad({ savedOpen = false }: { savedOpen?: boolean }) {
  const [memos, setMemos] = useState<Memo[]>([]);
  const [audio, setAudio] = useState('');
  const [level, setLevel] = useState(0);
  const [inputs, setInputs] = useState<MediaDeviceInfo[]>([]);
  const [inputDevice, setInputDevice] = useState('');
  const inputContext = useRef<AudioContext | null>(null);
  const meterTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const [seconds, setSeconds] = useState(0);
  const [intent, setIntent] = useState('Remember this');
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);
  const releaseInput = () => {
    if (meterTimer.current) clearInterval(meterTimer.current);
    meterTimer.current = null;
    if (inputContext.current && inputContext.current.state !== 'closed') void inputContext.current.close();
    inputContext.current = null;
    stream.current?.getTracks().forEach(track => track.stop());
  };
  useEffect(() => {
    mounted.current = true;
    const updateInputs = () => navigator.mediaDevices?.enumerateDevices().then(devices => {
      if (mounted.current) setInputs(devices.filter(device => device.kind === 'audioinput'));
    }).catch(() => {});
    updateInputs();
    navigator.mediaDevices?.addEventListener('devicechange', updateInputs);
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) setMemos(saved.filter((memo): memo is Memo => !!memo && typeof memo.id === 'string' && typeof memo.text === 'string' && typeof memo.intent === 'string' && typeof memo.created === 'string' && (memo.audio === undefined || typeof memo.audio === 'string')).slice(0, 8));
    } catch { setStatus('Saved memos could not be loaded on this device.'); }
    return () => { mounted.current = false; if (timeout.current) clearTimeout(timeout.current); if (recorder.current?.state === 'recording') recorder.current.stop(); releaseInput(); navigator.mediaDevices?.removeEventListener('devicechange', updateInputs); };
  }, []);
  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setSeconds(old => old + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);
  const persist = (next: Memo[]) => {
    try { localStorage.setItem(storageKey, JSON.stringify(next)); setMemos(next); return true; }
    catch { setStatus('Device storage is full or unavailable. Your draft is still here.'); return false; }
  };
  const save = () => {
    if (!audio || recording || busy) return;
    if (memos.length >= 8) { setStatus('Remove a saved memo to make room for another.'); return; }
    const memo: Memo = { id: crypto.randomUUID(), text: '', ...(audio ? { audio } : {}), intent, created: new Date().toISOString() };
    if (!persist([memo, ...memos])) return;
    setAudio(''); setSeconds(0);
    setStatus(intent === 'Remember this' ? 'Memo saved on this device.' : 'Request saved in this preview. Eli has not scheduled or executed it.');
  };
  const record = async () => {
    if (recording) { recorder.current?.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setStatus('Voice recording is unavailable in this browser. Try a browser with microphone support.'); return; }
    setBusy(true); setStatus('');
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: { ...(inputDevice ? { deviceId: { exact: inputDevice } } : {}), echoCancellation: true, noiseSuppression: true } });
      if (!mounted.current) { media.getTracks().forEach(track => track.stop()); return; }
      stream.current = media;
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (mounted.current) setInputs(devices.filter(device => device.kind === 'audioinput'));
      const ac = new AudioContext(); inputContext.current = ac;
      await ac.resume();
      const analyser = ac.createAnalyser(); analyser.fftSize = 1024;
      ac.createMediaStreamSource(media).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      meterTimer.current = setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        let peak = 0;
        for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
        if (mounted.current) setLevel(Math.min(1, peak * 5));
      }, 100);
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(type => MediaRecorder.isTypeSupported(type));
      const next = new MediaRecorder(media, mimeType ? { mimeType } : undefined); recorder.current = next;
      const chunks: BlobPart[] = [];
      next.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      next.onstop = async () => {
        if (timeout.current) clearTimeout(timeout.current);
        releaseInput();
        recorder.current = null;
        if (!mounted.current) return;
        setRecording(false); setBusy(true); setLevel(0);
        const blob = new Blob(chunks, { type: next.mimeType });
        const decoder = new AudioContext();
        try {
          const decoded = await decoder.decodeAudioData(await blob.arrayBuffer());
          let peak = 0;
          for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
            for (const sample of decoded.getChannelData(channel)) peak = Math.max(peak, Math.abs(sample));
          }
          if (peak < .001) {
            if (mounted.current) { setBusy(false); setStatus('No microphone sound was captured. Choose the correct microphone below, then record again. Watch the input level while speaking.'); }
            return;
          }
          const reader = new FileReader();
          reader.onload = () => { if (mounted.current) { setAudio(String(reader.result)); setBusy(false); setStatus('Voice captured. Play it back before saving.'); } };
          reader.onerror = () => { if (mounted.current) { setBusy(false); setStatus('Recording could not be read. Please try again.'); } };
          reader.readAsDataURL(blob);
        } catch {
          if (mounted.current) { setBusy(false); setStatus('This recording contains no playable audio. Record again and check the microphone input level.'); }
        } finally { await decoder.close(); }
      };
      next.onerror = () => {
        releaseInput();
        if (mounted.current) { setBusy(false); setRecording(false); setStatus('The microphone recording failed. Check the selected microphone and try again.'); }
      };
      setAudio(''); next.start(250); setSeconds(0); setRecording(true); setBusy(false);
      setStatus('Recording, up to 60 seconds. Stop when you are finished.');
      timeout.current = setTimeout(() => next.state === 'recording' && next.stop(), 60000);
    } catch { releaseInput(); setBusy(false); setStatus('Microphone access is unavailable. Check microphone permissions and try again.'); }
  };
  return <>
    <style>{voicePadStyles}</style>
    <section className={`eli-voice-pad ${recording ? 'is-recording' : ''}`} aria-label="Inbox voice pad">
      <div className="vp-heading"><div>{!savedOpen && <span>Inbox Memory</span>}<h3>Voice pad<span>.</span></h3></div><span className="vp-indicator">{recording ? 'Recording' : audio ? 'Unsaved' : 'Ready'}</span></div>
      <p className="vp-description">Capture a thought or leave Eli a request.</p>
      {inputs.length > 0 && <><label className="vp-input-label" htmlFor="vp-microphone">Microphone</label><select id="vp-microphone" value={inputDevice} disabled={recording || busy} onChange={event => setInputDevice(event.target.value)}><option value="">System default</option>{inputs.filter(device => device.deviceId && device.deviceId !== 'default').map((device,index) => <option key={device.deviceId} value={device.deviceId}>{device.label || `Microphone ${index+1}`}</option>)}</select></>}
      {recording && <div className="vp-input-monitor"><div role="meter" aria-label="Microphone input level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level*100)}><i style={{width:`${level*100}%`}}/></div><span>{level > .015 ? 'Microphone receiving sound' : 'Speak to check your microphone'}</span></div>}
      <button id="eli-voice-record" className="vp-record-button" aria-label={recording ? 'Stop recording' : 'Record a voice memo'} aria-pressed={recording} disabled={busy} onClick={record}>{recording ? <Square size={15} fill="currentColor"/> : <Mic size={17}/>}<span>{busy ? 'Preparing recording...' : recording ? 'Stop recording' : audio ? 'Record again' : 'Record a note'}</span>{recording && <time>00:{String(seconds).padStart(2,'0')}</time>}</button>
      <p className="vp-record-hint">{recording ? 'Recording / Stops automatically at 60 seconds' : 'Up to 60 seconds. Listen back before saving.'}</p>
      {audio && <div className="eli-audio-draft"><VoicePlayback src={audio} label="Memo recording preview"/><button className="mb-icon" aria-label="Discard recording" onClick={() => setAudio('')}><X size={13}/></button></div>}
      {audio && <><label htmlFor="eli-memo-intent" className="eli-visually-hidden">What should Eli do?</label>
      <select id="eli-memo-intent" value={intent} onChange={event => setIntent(event.target.value)}><option>Remember this</option><option>Remind me</option><option>Help me do this</option></select>
      <button className="mb-button mb-eli-cta" disabled={!audio || recording || busy} onClick={save}>Save voice memo<ArrowUpRight size={13}/></button></>}
      <span className="eli-memo-note">Local preview / Inbox Memory sync not connected</span>
      {status && <p className="eli-memo-status" role="status">{status}</p>}
      {savedOpen && !memos.length && <p className="vp-description">No saved memos yet.</p>}
      {memos.length > 0 && <details className="eli-saved-memos" open={savedOpen || undefined}><summary>Saved memos <span>{memos.length}</span></summary>{memos.map(memo => <article key={memo.id}><div><span>{memo.intent}</span><button className="mb-icon" aria-label={`Delete memo ${memo.text || 'voice recording'}`} onClick={() => persist(memos.filter(item => item.id !== memo.id))}><Trash2 size={12}/></button></div>{memo.text && <p>{memo.text}</p>}{memo.audio && <VoicePlayback src={memo.audio} label="Saved voice memo"/>}<small>{new Date(memo.created).toLocaleDateString()} {memo.intent !== 'Remember this' && ' / Request only'}</small></article>)}</details>}
    </section>
  </>;
}

export function EliTalkButton({ onStart, onReview, taskLabel }: { onStart: () => void; onReview?: () => void; taskLabel?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return <><button className="mb-button eli-talk-trigger" onClick={() => dialog.current?.showModal()}><span className="eli-talk-mic"><Mic size={20}/></span><span>Talk to Eli</span><ArrowUpRight size={18}/></button>
    <dialog ref={dialog} className="mb-modal eli-talk-dialog" aria-labelledby="eli-talk-title" onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}><div className="mb-modal-top"><span className="mb-eyebrow">ELI / INBOX</span><button className="mb-icon" aria-label="Close Talk to Eli" onClick={() => dialog.current?.close()}><X size={18}/></button></div><h2 id="eli-talk-title">Talk to Eli</h2><p>Bring the work into focus. Choose what you want to work through.</p>{onReview && <button className="mb-button mb-eli-cta" onClick={() => { dialog.current?.close(); onReview(); }}>Review {taskLabel}<ArrowUpRight size={15}/></button>}<button className="mb-button mb-eli-cta" onClick={() => { dialog.current?.close(); onStart(); }}>Work through my prepared tasks<ArrowUpRight size={15}/></button><button className="mb-button mb-secondary" onClick={() => { dialog.current?.close(); document.getElementById('eli-voice-record')?.focus(); }}>Record a request</button><p className="eli-memo-note">Interactive preview. Live conversation with Eli is not connected.</p></dialog>
  </>;
}

function VoicePlayback({ src, label }: { src: string; label: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [error, setError] = useState('');
  return <div className="vp-playback"><audio ref={ref} controls preload="metadata" src={src} aria-label={label} onError={() => setError('This clip cannot be played. Please record it again.')} onPlay={() => setError('')}/><button className="vp-play-audio" onClick={() => {
    const player = ref.current;
    if (!player) return;
    player.muted = false; player.volume = 1;
    void player.play().catch(() => setError('Playback could not start. Check your browser audio output.'));
  }}>Play with sound</button>{error && <p role="status">{error}</p>}</div>;
}
