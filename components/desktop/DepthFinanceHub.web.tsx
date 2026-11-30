import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, CalendarClock, ChartNoAxesCombined, ChevronRight, MessageCircle, Mic, PhoneOff, ReceiptText, Video, Wallet } from 'lucide-react';
import { useRouter } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useSupabase } from '@/providers';
import { useAuthFetch } from '@/lib/authenticatedFetch';
import { useVoice } from '@/hooks/useVoice';
import { isLocalSyntheticAuthBypass } from '@/lib/supabaseRuntime';
import { normalizeFinanceSnapshot, buildFinnStoryContext, type FinanceSnapshot } from '@/components/finance/storytelling/financeStoryData';
import { FinnChatModal } from '@/components/finance/FinnChatModal';
import { FinnWakeOverlay } from './AvaWakeOverlay.web';
import { depthCashAmount, depthCashRecord, readDepthCash, type DepthCashView } from './depthFinanceData';
import { depthFinanceStyles } from './depthFinanceStyles';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const compactDollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
const shortDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
const amount = (value: number | null) => value === null ? '—' : dollars.format(value);
const signedAmount = (value: number, outflow: boolean) => `${outflow ? '−' : '+'}${dollars.format(value)}`;
type InvoiceMetrics = {
  count: number | null;
  total: number;
  outstanding: number | null;
  openCount: number | null;
  aging: number[] | null;
};
const sampleOverdue: InvoiceMetrics = { count: null, total: 12800, outstanding: 42900, openCount: 4, aging: [6000, 4800, 2000] };
const finnPlanRequired = 'Anam requires an active plan to start Finn video.';
const ratio = (part: number, whole: number) => Math.min(1, Math.max(0, part / whole));
const percentage = (value: number) => `${Math.round(value * 100)}%`;

function InvoiceOverview({ metrics, openOverdue }: { metrics: InvoiceMetrics | null; openOverdue: () => void }) {
  const outstanding = metrics?.outstanding ?? null;
  const overdue = metrics?.total ?? null;
  const share = outstanding && overdue !== null && outstanding >= overdue ? ratio(overdue, outstanding) : null;
  const aging = metrics?.aging;
  const buckets = ['1–14 days', '15–30 days', '31+ days'];

  return <section className="depth-finance-invoice-metrics" aria-label="Invoice metrics">
    <header>
      <h3><ReceiptText size={17} /> Invoice metrics</h3>
      <button type="button" onClick={openOverdue}>View overdue <ChevronRight size={14} /></button>
    </header>
    <div className="depth-finance-invoice-figures">
      <div><span>Open invoice balance</span><strong>{amount(outstanding)}</strong>
        {metrics?.openCount != null && <small>{metrics.openCount} open {metrics.openCount === 1 ? 'invoice' : 'invoices'}</small>}</div>
      <div><span>Past-due balance</span><strong data-risk={Boolean(overdue)}>{amount(overdue)}</strong>
        {metrics?.count != null && <small>{metrics.count} past due</small>}</div>
      <div><span>Share past due</span><strong data-risk={Boolean(share)}>{share === null ? '—' : percentage(share)}</strong></div>
    </div>
    {aging && <div className="depth-finance-aging">
      <h4>Past-due aging</h4>
      <div className="depth-finance-aging-track" aria-hidden="true">
        {aging.map((value, index) => <span key={buckets[index]} style={{ flexGrow: value }} />)}
      </div>
      <div className="depth-finance-aging-legend">
        {aging.map((value, index) => <span key={buckets[index]}><i aria-hidden="true" />{buckets[index]} <b>{amount(value)}</b></span>)}
      </div>
    </div>}
    {!aging && share !== null && <div className="depth-finance-aging-track" aria-hidden="true">
      <span style={{ flexGrow: share }} /><span className="depth-finance-open-share" style={{ flexGrow: 1 - share }} />
    </div>}
  </section>;
}

function CashBridge({ cash, inflows, outflows }: { cash: number; inflows: number; outflows: number }) {
  const receiptBalance = cash + inflows;
  const ending = receiptBalance - outflows;
  const bars = [
    { title: 'Opening cash', value: amount(cash), start: 0, end: cash, color: 'blue' },
    { title: 'Expected in', value: signedAmount(inflows, false), start: cash, end: receiptBalance, color: 'green' },
    { title: 'Expected out', value: signedAmount(outflows, true), start: receiptBalance, end: ending, color: 'amber' },
    { title: 'Projected cash', value: amount(ending), start: 0, end: ending, color: ending < 0 ? 'risk' : 'projection' },
  ];
  const floor = Math.min(0, cash, receiptBalance, ending);
  const ceiling = Math.max(1, cash, receiptBalance, ending);
  const position = (value: number) => 100 - (value - floor) / (ceiling - floor) * 93;
  return <>
    <div className="depth-finance-waterfall">
      <div className="depth-finance-waterfall-zero" style={{ top: `${position(0)}%` }} aria-hidden="true" />
      {bars.map((bar, index) => <div key={bar.title} className="depth-finance-bar-column">
        <span className="depth-finance-bar" data-color={bar.color} aria-hidden="true" style={{
          top: `${Math.min(position(bar.start), position(bar.end))}%`,
          height: `${Math.abs(position(bar.start) - position(bar.end))}%`,
        }} />
        {index < bars.length - 1 && <span className="depth-finance-bar-connector" aria-hidden="true" style={{ top: `${position(bar.end)}%` }} />}
      </div>)}
    </div>
    <div className="depth-finance-waterfall-labels">
      {bars.map(bar => <div key={bar.title} data-color={bar.color}><strong>{bar.value}</strong><span>{bar.title}</span></div>)}
    </div>
  </>;
}

function CashForecast({ days }: { days: DepthCashView['forecast'] }) {
  const gradient = useId();
  const low = days.reduce((lowest, day) => day.balance < lowest.balance ? day : lowest, days[0]);
  const [selectedKey, selectDay] = useState<string | null>(null);
  const selected = days.find(day => day.key === selectedKey) ?? low;
  const floor = Math.min(0, low.balance);
  const ceiling = Math.max(1, ...days.map(day => day.balance));
  const x = (index: number) => 22 + index * 76;
  const y = (balance: number) => 105 - (balance - floor) / (ceiling - floor) * 91;
  const path = days.map((day, index) => `${index ? 'L' : 'M'} ${x(index)} ${y(day.balance)}`).join(' ');
  return <>
    <div className="depth-finance-line">
      <svg viewBox="0 0 500 112" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id={gradient} x2="0" y2="1"><stop stopColor="#2886ff" stopOpacity=".38" /><stop offset="1" stopColor="#2886ff" stopOpacity=".02" /></linearGradient></defs>
        {[14, 44, 75, 105].map(guide => <line key={guide} x1="0" x2="500" y1={guide} y2={guide} stroke="#b5ceef24" />)}
        <path d={`${path} L ${x(6)} 105 H ${x(0)} Z`} fill={`url(#${gradient})`} />
        <path d={path} fill="none" stroke="#46a1ff" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      {days.map((day, index) => <span key={day.key} className="depth-finance-line-point" data-selected={day === selected}
        data-low={day === low} aria-hidden="true" style={{ left: `${x(index) / 5}%`, top: `${y(day.balance) / 1.12}%` }} />)}
      <div className="depth-finance-line-scale" aria-hidden="true">
        <span>{compactDollars.format(ceiling)}</span><span>{compactDollars.format(floor)}</span>
      </div>
    </div>
    <div className="depth-finance-day-buttons" aria-label="Forecast days">
      {days.map(day => <button key={day.key} type="button" aria-pressed={day === selected}
        aria-label={`${shortDate.format(day.date)}, ${amount(day.balance)} projected${day === low ? ', lowest balance' : ''}`}
        onClick={() => selectDay(day.key)}>{weekday.format(day.date)} {day.date.getDate()}</button>)}
    </div>
    <div className="depth-finance-day-detail" aria-live="polite">
      <div><strong>{shortDate.format(selected.date)}</strong>{selected === low && <span className="depth-finance-low">Lowest projected balance</span>}</div>
      <strong>{amount(selected.balance)}</strong>
      {selected.movements.length ? <ul>
        {selected.movements.map((entry, index) => <li key={index}>
          <span>{entry.label}</span><b data-color={entry.direction === 'inflow' ? 'green' : 'amber'}>{signedAmount(entry.amount, entry.direction === 'outflow')}</b>
        </li>)}
      </ul> : <span>No scheduled movements</span>}
    </div>
  </>;
}

export default function DepthFinanceHub({ stageActive }: { stageActive: boolean }) {
  const router = useRouter();
  const isFocused = useIsFocused();
  const active = stageActive && isFocused;
  const activeRef = useRef(active);
  const releaseWakeMic = useRef<(() => Promise<boolean>) | null>(null);
  const { session, suiteId } = useSupabase();
  const { authenticatedFetch } = useAuthFetch();
  const token = session?.access_token;
  const orb = useRef<HTMLVideoElement>(null);
  const [snapshot, setSnapshot] = useState<FinanceSnapshot | null>(null);
  const [overdue, setOverdue] = useState<InvoiceMetrics | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [voiceStarting, setVoiceStarting] = useState(false);
  const [voiceError, setVoiceError] = useState(false);
  const [orbFailed, setOrbFailed] = useState(false);
  const [videoState, setVideoState] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [videoToken, setVideoToken] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const videoFrame = useRef<HTMLIFrameElement>(null);
  const videoRequest = useRef<AbortController | null>(null);
  const { sample, cash, inflows, outflows, asOf, payment, forecast } = readDepthCash(snapshot);
  const screenContext = [
    buildFinnStoryContext('money', null, snapshot),
    sample ? 'Aspire Depth is displaying fictional sample figures. They do not authorize any work.' : '',
  ].filter(Boolean).join(' ');
  const voice = useVoice({ agent: 'finn', suiteId: suiteId ?? undefined, accessToken: token, screenContext });
  const endVoice = useRef(voice.endSession);
  endVoice.current = voice.endSession;

  const releaseVideo = useCallback(() => {
    videoRequest.current?.abort();
    videoRequest.current = null;
    videoFrame.current?.contentWindow?.postMessage({ source: 'aspire-depth', type: 'stop' }, window.location.origin);
  }, []);

  const stopVideo = useCallback((error: string | null = null) => {
    releaseVideo();
    setVideoState('idle');
    setVideoToken(null);
    setVideoError(error);
  }, [releaseVideo]);

  useEffect(() => {
    activeRef.current = active;
    if (!active) {
      setChatOpen(false);
      stopVideo();
    }
    return () => {
      activeRef.current = false;
      if (!active) return;
      endVoice.current();
      releaseVideo();
    };
  }, [active, releaseVideo, stopVideo]);

  useEffect(() => {
    if (!active || videoState === 'idle') return;
    function handleVideoMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== videoFrame.current?.contentWindow ||
          event.data?.source !== 'finn-anam-frame') return;
      if (event.data.type === 'connected') setVideoState('connected');
      if (event.data.type === 'closed') stopVideo();
      if (event.data.type === 'error') {
        const { code, stage } = event.data;
        const message = code === 'plan_required' ? finnPlanRequired :
          code === 'microphone_blocked' ? 'Allow microphone access to start Finn video.' :
          stage === 'setup' || stage === 'cutout' ? 'Finn’s transparent video could not initialize.' :
          'Finn video could not connect. Try again.';
        stopVideo(message);
      }
    }
    const timeout = videoState === 'connecting' ? window.setTimeout(() => {
      stopVideo('Finn’s video took too long to connect. Try again.');
    }, 40_000) : undefined;
    window.addEventListener('message', handleVideoMessage);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('message', handleVideoMessage);
    };
  }, [active, videoState, stopVideo]);

  async function toggleVideo() {
    if (videoState !== 'idle' || videoRequest.current) {
      stopVideo();
      return;
    }
    if (voice.isActive) voice.endSession();
    const micReleased = releaseWakeMic.current?.();
    setVoiceError(false);
    setVideoState('connecting');
    setVideoError(null);
    const controller = new AbortController();
    videoRequest.current = controller;
    try {
      if (micReleased && !(await micReleased)) throw new Error('Wake microphone did not release');
      if (controller.signal.aborted) return;
      const response = await authenticatedFetch('/api/anam/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ persona: 'finn', surface: 'depth' }),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (controller.signal.aborted) return;
      if (!response.ok) {
        const message = response.status === 402 || data?.anamStatus === 402 ? finnPlanRequired :
          data?.error === 'DEPTH_ANAM_TEST_OTHER_PERSONA' ? 'Depth test video is currently set to Ava.' :
          response.status === 401 ? 'Sign in again to start Finn video.' : 'Finn video could not connect. Try again.';
        stopVideo(message);
        return;
      }
      if (typeof data?.sessionToken !== 'string' || !data.sessionToken) throw new Error('No session token');
      if (data.presentation === 'depth-test-cutout' && data.persona !== 'finn') {
        stopVideo('The local video server must reload before it can use Finn’s test avatar.');
        return;
      }
      setVideoToken(data.sessionToken);
    } catch {
      if (!controller.signal.aborted) stopVideo('Finn video could not connect. Try again.');
    }
  }

  async function toggleVoice() {
    if (voice.isActive) {
      voice.endSession();
      return;
    }
    const micReleased = releaseWakeMic.current?.();
    setVoiceStarting(true);
    try {
      if (micReleased && !(await micReleased)) throw new Error('Wake microphone did not release');
      if (!activeRef.current) return;
      await voice.startSession();
    } catch {
      setVoiceError(true);
    } finally {
      setVoiceStarting(false);
    }
  }

  function openChat() {
    if (voice.isActive) voice.endSession();
    setVoiceError(false);
    setChatOpen(true);
  }

  useEffect(() => {
    if (!stageActive || !token || !suiteId || isLocalSyntheticAuthBypass()) return;
    const controller = new AbortController();
    async function read(path: string) {
      const response = await authenticatedFetch(path, { signal: controller.signal });
      return response.ok ? response.json() : null;
    }
    void read('/api/finance/snapshot').then(data => {
      if (!controller.signal.aborted) setSnapshot(normalizeFinanceSnapshot(data));
    }).catch(() => {});
    void read('/api/stripe/invoices/summary').then(data => {
      if (controller.signal.aborted) return;
      const summary = depthCashRecord(data);
      const entry = depthCashRecord(summary.overdue);
      const count = depthCashAmount(entry.count);
      const total = depthCashAmount(entry.total);
      const open = depthCashRecord(summary.outstanding);
      const outstanding = depthCashAmount(open.total);
      const openCount = depthCashAmount(open.count);
      const aging = Array.isArray(entry.aging) && entry.aging.length === 3 &&
        entry.aging.every(value => typeof value === 'number' && Number.isFinite(value) && value >= 0) ? entry.aging as number[] : null;
      setOverdue(count === null || total === null ? null : { count, total, outstanding, openCount, aging });
    }).catch(() => {});
    return () => controller.abort();
  }, [authenticatedFetch, stageActive, suiteId, token]);

  useEffect(() => {
    const video = orb.current;
    if (!video) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncPlayback = () => {
      if (active && videoState !== 'connected' && !preference.matches) void video.play().catch(() => {});
      else video.pause();
    };
    syncPlayback();
    preference.addEventListener('change', syncPlayback);
    return () => preference.removeEventListener('change', syncPlayback);
  }, [active, videoState]);

  const invoiceRisk = sample ? sampleOverdue : overdue;
  const bridgeReady = cash !== null && inflows !== null && outflows !== null;
  const freshness = asOf ? `Balance as of ${shortDate.format(new Date(asOf))}` : 'Balance unavailable';
  const briefing = payment ?
    `${payment.label} is the next scheduled cash commitment, at ${amount(payment.amount)}.` :
    'Ask Finn about cash commitments, payroll timing, or outstanding receivables.';

  return <div className="depth-finance">
    <style>{depthFinanceStyles}</style>
    {active && token && !chatOpen && !voiceStarting && !voice.isActive && videoState === 'idle' && <FinnWakeOverlay micRelease={releaseWakeMic} />}
    <div className="depth-finance-scroll">
      <div className="depth-finance-body">
        <section className="depth-finance-finn" aria-label="Finn, Finance Hub">
          <div className="depth-finance-identity"><span className="depth-finance-monogram" aria-hidden="true">F</span>
            <div><h2>Finn</h2><span>Finance Hub</span></div>
          </div>
          <div className="depth-finance-orb" data-live={videoState === 'connected'}>
            {videoToken && <iframe ref={videoFrame} title="Live Finn video"
              className="depth-finance-live-video" data-connected={videoState === 'connected'}
              src="/ava-depth-test.html?persona=finn&v=7" allow="microphone; autoplay"
              onLoad={() => videoFrame.current?.contentWindow?.postMessage(
                { source: 'aspire-depth', type: 'start', sessionToken: videoToken }, window.location.origin,
              )} />}
            {orbFailed ? <img src="/finance-story/finn-orb-alpha.png" alt="" /> :
              <video ref={orb} src="/finance-story/finn-orb-alpha.webm" poster="/finance-story/finn-orb-alpha.png"
                preload={stageActive ? 'auto' : 'none'} muted loop playsInline disablePictureInPicture
                aria-hidden="true" onError={() => setOrbFailed(true)} />}
          </div>
          <div className="depth-finance-briefing">
            <h3>Your cash briefing</h3>
            <p>{briefing}</p>
            <div className="depth-finance-conversation" role="group" aria-label="Talk with Finn">
              <button type="button" aria-pressed={voice.isActive} disabled={voiceStarting || videoState !== 'idle'} onClick={() => {
                setVoiceError(false);
                void toggleVoice();
              }}>{voice.isActive ? <PhoneOff size={18} /> : <Mic size={18} />}
                {voice.isActive ? 'End voice with Finn' : 'Voice with Finn'}</button>
              <button type="button" disabled={voiceStarting} aria-pressed={videoState === 'connected'} onClick={() => void toggleVideo()}><Video size={18} />
                {videoState === 'connecting' ? 'Cancel video' : videoState === 'connected' ? 'End video' : 'Video with Finn'}</button>
              <button type="button" disabled={voiceStarting || videoState !== 'idle'} onClick={openChat}><MessageCircle size={18} /> Chat with Finn</button>
            </div>
            {(videoState === 'connecting' || videoError) && <p role="status" className="depth-finance-voice-status">
              {videoError ?? 'Connecting to Finn…'}
            </p>}
            {(voiceStarting || voice.isActive || voiceError || voice.status === 'error') && <p role="status" className="depth-finance-voice-status">
              {voiceError || voice.status === 'error' ? 'Finn voice could not connect.' : voiceStarting ? 'Connecting to Finn…' :
                voice.status === 'speaking' ? 'Finn is speaking' : voice.status === 'thinking' ? 'Finn is thinking' : 'Finn is listening'}
            </p>}
          </div>
        </section>
        <div className="depth-finance-metrics">
          <div className="depth-finance-balances">
            <div className="depth-finance-balance">
              <div><Wallet size={17} /> Cash available today</div>
              <strong>{amount(cash)}</strong><span>{sample ? 'Sample data' : freshness}</span>
            </div>
            <div className="depth-finance-payment">
              <div><CalendarClock size={16} /> Next major payment</div>
              <strong>{amount(payment?.amount ?? null)}</strong>
              <span>{payment?.date ? `${payment.label} · ${shortDate.format(new Date(`${payment.date}T12:00:00`))}` : payment?.label ?? 'Scheduled date unavailable'}</span>
            </div>
          </div>
          <section className="depth-finance-chart" aria-label={forecast.length ? 'Seven-day cash forecast' : 'Cash bridge'}>
            <header><div><ChartNoAxesCombined size={17} /><h3>{forecast.length ? '7-day cash outlook' : 'Cash bridge'}</h3></div>
              <span>{forecast.length ? 'End-of-day projection' : sample ? 'Sample week' : 'Reported totals'}</span></header>
            {forecast.length ? <CashForecast days={forecast} /> : bridgeReady ?
              <CashBridge cash={cash} inflows={inflows} outflows={outflows} /> :
              <p className="depth-finance-chart-empty">Cash and payment totals are needed to show a projection.</p>}
          </section>
          <InvoiceOverview metrics={invoiceRisk} openOverdue={() => router.push({ pathname: '/finance-hub/invoices', params: { status: 'overdue' } })} />
        </div>
      </div>
    </div>
    <footer><button type="button" className="depth-finance-enter" onClick={() => router.push('/finance-hub')}>
      <ArrowUpRight size={20} /> Enter Finance Hub
    </button></footer>
    {active && chatOpen && createPortal(
      <FinnChatModal visible screenContext={screenContext} onClose={() => setChatOpen(false)} />,
      document.body,
    )}
  </div>;
}
