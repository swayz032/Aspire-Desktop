/**
 * Aspire Living Island — homepage-only interactive VISUAL PROTOTYPE.
 * Original Aspire implementation with installed Motion; not Lightswind Pro source.
 * All call/flight/hotel examples are mock data. No live communication or booking actions.
 */
import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { AspireGlassLayer } from './AspireDepthGlass';
import { AudioLines, PhoneIncoming, Video, Plane, Hotel, AlertTriangle, Sparkles, ChevronDown, VolumeX, Check, RotateCcw, Clock3, CalendarDays, CloudSun } from 'lucide-react';

type IslandScene = 'idle' | 'ava' | 'phone' | 'video' | 'flight' | 'hotel' | 'rescue';
const ASPIRE_BLUE = '#3B82F6';
const INCOMING_GREEN = '#34C759';
const ALERT_RED = '#FF3B30';
const NEUTRAL_WHITE = '#FFFFFF';
const scenes: { key: IslandScene; label: string; caption: string }[] = [
  { key: 'idle', label: 'Resting', caption: 'Quiet default' },
  { key: 'ava', label: 'Ava voice', caption: 'Listening' },
  { key: 'phone', label: 'Phone call', caption: 'Silently ringing' },
  { key: 'video', label: 'Video invite', caption: 'Silently ringing' },
  { key: 'flight', label: 'Flight status', caption: 'Live journey' },
  { key: 'hotel', label: 'Hotel stay', caption: 'Check-in' },
  { key: 'rescue', label: 'Flight disruption', caption: 'AI travel rescue' },
];
const details: Record<IslandScene, { top: string; bottom: string; category: string; accent: string; Icon: typeof Plane }> = {
  idle: { top: 'Aspire', bottom: '', category: 'LOCAL TIME', accent: ASPIRE_BLUE, Icon: Sparkles },
  ava: { top: 'Ava is listening', bottom: 'Voice session · example', category: 'VOICE', accent: NEUTRAL_WHITE, Icon: AudioLines },
  phone: { top: 'Jordan Lee · incoming call', bottom: 'Silently ringing · minimized', category: 'PHONE', accent: INCOMING_GREEN, Icon: PhoneIncoming },
  video: { top: 'Video invite · Avery', bottom: 'Silently ringing · minimized', category: 'VIDEO', accent: INCOMING_GREEN, Icon: Video },
  flight: { top: 'AA 1842 · Gate B12', bottom: 'Departure in 42 min · example', category: 'FLIGHT', accent: NEUTRAL_WHITE, Icon: Plane },
  hotel: { top: 'The Park Avenue', bottom: 'Check-in tomorrow · 3 PM', category: 'HOTEL', accent: NEUTRAL_WHITE, Icon: Hotel },
  rescue: { top: 'Flight schedule changed', bottom: 'Ava can review alternatives', category: 'TRAVEL', accent: ALERT_RED, Icon: AlertTriangle },
};
const font = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

export default function AspireLivingIsland({ depth = false }: { depth?: boolean }) {
  const [scene, setScene] = useState<IslandScene>('idle');
  const [menuOpen, setMenuOpen] = useState(false);
  const [idleView, setIdleView] = useState<0 | 1 | 2>(0);
  const [localNow, setLocalNow] = useState(() => new Date());
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
  const reducedMotion = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  // Idle rotates only while the island is resting; genuine live events take priority.
  const idleSlides = [
    { ...details.idle, top: new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(localNow), category: 'LOCAL TIME', Icon: Clock3, accent: ASPIRE_BLUE },
    { ...details.idle, top: new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(localNow), category: 'TODAY', Icon: CalendarDays, accent: ASPIRE_BLUE },
    { ...details.idle, top: '72°F · Sunny', category: 'WEATHER · SAMPLE', Icon: CloudSun, accent: ASPIRE_BLUE },
  ] as const;
  const d = scene === 'idle' ? idleSlides[idleView] : details[scene];
  const Icon = d.Icon;
  // Narrower desktop headers give space back to the company / account controls.
  const islandWidth = viewportWidth < 1100 ? 230 : 264;
  // Clock and date are real browser-local values; weather is explicitly demo data.
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => setLocalNow(new Date()), 10_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (scene !== 'idle' || menuOpen) return;
    const timer = window.setInterval(() => setIdleView(previous => ((previous + 1) % 3) as 0 | 1 | 2), 5_500);
    return () => window.clearInterval(timer);
  }, [scene, menuOpen]);
  useEffect(() => {
    if (!menuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setMenuOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => { document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('keydown', closeEscape); };
  }, [menuOpen]);
  return (
    <div ref={root} data-testid="aspire-living-island" style={{ width: '100%', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font, zIndex: menuOpen ? 900 : 1, transform: 'translateY(7px)' }}>
      <button
        type="button"
        data-testid="aspire-island-trigger"
        aria-label={'Aspire Living Island preview, ' + (scene === 'idle' ? d.category : scenes.find(s => s.key === scene)?.label) + '. Select to change state'}
        aria-expanded={menuOpen}
        aria-controls="aspire-island-preview-menu"
        onClick={() => setMenuOpen(!menuOpen)}
        style={{ position: 'relative', flexShrink: 1, width: islandWidth, height: 44, borderRadius: 24, maxWidth: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '0 12px',
          overflow: 'hidden', textAlign: 'left', cursor: 'pointer', color: NEUTRAL_WHITE,
          isolation: depth ? 'isolate' : undefined, background: depth ? 'transparent' : '#0A0A0A',
          border: '1px solid '+d.accent+'B0', boxSizing: 'border-box',
          transition: 'border-color .28s ease, box-shadow .28s ease',
          boxShadow: (menuOpen ? '0 15px 45px rgba(0,0,0,.6), ' : '0 9px 26px rgba(0,0,0,.45), ')
            + 'inset 0 1px 0 rgba(255,255,255,.12), inset 0 0 11px '+d.accent+'1A, 0 0 8px '+d.accent+'5A, 0 0 19px '+d.accent+'28' }}>
        {depth && <span style={{ position: 'absolute', inset: 0, zIndex: -1, pointerEvents: 'none' }}><AspireGlassLayer /></span>}
        {/* Thin, crisp glass reflection over an opaque Aspire-black body; no cloudy/frosted overlay. */}
        <span aria-hidden="true" style={{ position: 'absolute', pointerEvents: 'none', top: 1, left: 13, right: 13, height: 1,
          background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,.16) 16%, rgba(255,255,255,.30) 42%, rgba(255,255,255,.13) 76%, transparent 100%)' }} />
        <span aria-hidden="true" style={{ position: 'absolute', pointerEvents: 'none', top: 2, left: 18, width: '34%', height: 3,
          background: 'linear-gradient(180deg, rgba(255,255,255,.045), transparent)' }} />
        <span style={{ width: 31, height: 31, borderRadius: 12, flexShrink: 0, display: 'grid', placeItems: 'center', color: d.accent, background: 'rgba(111,163,228,.10)', border: '1px solid rgba(138,173,230,.12)' }}>
          <Icon size={17} strokeWidth={1.9} />
        </span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={scene === 'idle' ? `idle-${idleView}` : scene} initial={reducedMotion ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: reducedMotion ? 0 : .16 }} style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, lineHeight: 1.3 }}>
            <span style={{ color: d.accent, fontSize: 8, letterSpacing: 1.5, fontWeight: 750 }}>{d.category}{scene !== 'idle' ? ' · DEMO' : ''}</span>
            <span style={{ fontSize: scene === 'idle' ? 12.5 : 12.2, fontWeight: 690, letterSpacing: .05, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{d.top}</span>
            {scene !== 'idle' && <span style={{ fontSize: 10, color: '#9AACCA', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{d.bottom}</span>}
          </motion.span>
        </AnimatePresence>
        {scene === 'idle' && <span style={{ fontSize: 8, color: '#9A9A9E', letterSpacing: 1, fontWeight: 700, whiteSpace: 'nowrap' }}>PREVIEW</span>}
        {scene === 'ava' && (
          <span aria-hidden="true" style={{ height: 24, display: 'flex', alignItems: 'center', gap: 3 }}>
            {[11,19,14,23,11].map((height, i) => <motion.span key={i}
              animate={reducedMotion ? { height } : { height: [height, 5, height] }}
              transition={reducedMotion ? { duration: 0 } : { duration: 1.2, repeat: Infinity, delay: i * .11 }}
              style={{ display: 'block', width: 3, borderRadius: 3, background: d.accent }}/>)}
          </span>
        )}
        {(scene === 'phone' || scene === 'video') && <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, color: d.accent }}>
          <VolumeX size={17}/><span style={{ fontSize: 7, letterSpacing: .5, fontWeight: 750 }}>SILENT</span></span>}
        {(scene === 'flight' || scene === 'hotel' || scene === 'rescue') && <span style={{ width: 6, height: 6, borderRadius: 6, background: d.accent, boxShadow: '0 0 9px '+d.accent }}/>}
        <ChevronDown size={13} color="#91A2BE" style={{ flexShrink: 0, transform: menuOpen ? 'rotate(180deg)' : undefined, transition: 'transform .18s' }}/>
      </button>
      {menuOpen && <div id="aspire-island-preview-menu" data-testid="aspire-island-preview-menu" role="group" aria-label="Preview island states"
        style={{ position: 'absolute', zIndex: 1200, left: '50%', top: 66, transform: 'translateX(-50%)',
          width: 358, maxWidth: 'min(358px, calc(100vw - 40px))', boxSizing: 'border-box', padding: 14, borderRadius: 19,
          background: '#0A0A0A',
          border: '1px solid rgba(255,255,255,.14)', boxShadow: '0 22px 70px rgba(0,0,0,.65)',
          backdropFilter: 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 }}>
          <span style={{ fontSize: 11, fontWeight: 720, letterSpacing: .4, color: '#E1E9F9' }}>Living Island · Preview states</span>
          <button type="button" onClick={() => { setScene('idle'); setIdleView(0); setMenuOpen(false); }} style={{ background: 'transparent', border: 0, color: '#A5B6D1', fontSize: 10, display: 'flex', alignItems: 'center', cursor: 'pointer', gap: 4 }}>
            <RotateCcw size={11}/> Reset
          </button>
        </div>
        <div style={{ fontSize: 10, color: '#8696B3', lineHeight: 1.5, marginBottom: 10 }}>Clock/date show local time. Weather and all Ava, phone, video, flight, and hotel states use clearly labeled demo data.</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
          {scenes.map(option => <button key={option.key} type="button"
            aria-label={'Preview '+option.label}
            onClick={() => { setScene(option.key); setMenuOpen(false); }}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4, textAlign: 'left', padding: '10px 9px',
              borderRadius: 10, cursor: 'pointer', background: scene === option.key ? 'rgba(59,130,246,.15)' : 'rgba(255,255,255,.033)',
              border: '1px solid '+(scene === option.key ? 'rgba(59,130,246,.46)' : 'rgba(255,255,255,.06)'),
              color: '#E6ECF8' }}>
            <span style={{ minWidth: 0 }}><span style={{ display: 'block', fontSize: 11, fontWeight: 660 }}>{option.label}</span>
              <span style={{ display: 'block', fontSize: 9, color: '#91A1BB', marginTop: 2 }}>{option.caption}</span></span>
            {scene === option.key && <Check size={13} color={ASPIRE_BLUE} />}
          </button>)}
        </div>
        <div style={{ fontSize: 9, color: '#6F809B', marginTop: 11 }}>Click the island again to switch the active scenario.</div>
      </div>}
    </div>
  );
}
