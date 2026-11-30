/**
 * Living Geography — the "My Jobs" lens of Portal One (Magic Canvas V1.1).
 *
 * Google Maps 3D (`Map3DElement`, maps3d library, weekly channel via the shared loader) with named
 * Spatial Bubbles (`MarkerInteractiveElement` + custom HTML). One map instance stays mounted; selecting
 * a bubble flies the camera to the job site, Back/Escape restores the saved overview camera, and a
 * manual drag cancels any camera flight. Manual clicks and voice (Test Tim via the canvas bridge) go
 * through the same `focus` / `restore` operations, and acks report what actually happened.
 * If the 3D map or anchors are unavailable, an offline schematic (clearly labelled) takes over.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import 'glassy-liquid/elements'; // registers <glass-surface> for the imperatively built map bubbles
import { GlassButton, GlassSurface } from 'glassy-liquid/react';
import { loadGoogleMaps } from '@/lib/googleMapsLoader';
import { registerCanvasBridge, type CanvasAck, type CanvasCommand } from '@/lib/magicCanvas/canvasBridge';
import { projectStatus, type BusinessProject, type BusinessWorld } from './businessWorld';
import { overviewCamera, widen, type Camera } from './mapCamera';
import { ProjectFocus, type FocusPhase, type Rect } from './ProjectFocus.web';
import { projectInsight } from './projectInsight';
import { AnimatePresence, motion } from 'motion/react';
import { FloatingRemote, type Lens } from './FloatingRemote.web';
import { ScheduleLens, WorkforceLens } from './Lenses.web';
import type { ProjectContext } from './ProjectContexts.web';
import type { TestTimVoiceState } from '@/hooks/useTestTimVoice.web';

interface Map3D extends HTMLElement {
  heading?: number;
  flyCameraTo(options: { endCamera: Camera; durationMillis?: number }): void;
  stopCameraAnimation(): void;
}
type ElementCtor<T extends HTMLElement> = new (options: Record<string, unknown>) => T;
type Maps3dLibrary = { Map3DElement: ElementCtor<Map3D>; MarkerInteractiveElement: ElementCtor<HTMLElement> };
type MapMode = 'loading' | 'map' | 'schematic';
type MarkerEntry = { marker: HTMLElement; bubble: HTMLElement };

const FOCUS_MS = 1200;
const RESTORE_MS = 1100;
const ACK_GRACE_MS = 1500;
const FOCUS_RANGE_M = 650;
const FOCUS_TILT = 62;

const isMapped = (p: BusinessProject): p is BusinessProject & { anchor: { geocodeState: 'resolved'; lat: number; lng: number } } =>
  p.anchor.geocodeState === 'resolved';
const showByDefault = (p: BusinessProject) => p.lifecycle !== 'completed';

/** CanvasScript reveal layers → project detail contexts (routes/weather have no data yet). */
const LAYER_CONTEXT: Partial<Record<string, ProjectContext>> = {
  progress: 'overview', people: 'crew', equipment: 'crew', schedule: 'schedule',
  materials: 'materials', suppliers: 'materials', budget: 'money', evidence: 'files',
};

/** Liquid-glass material shared by every bubble (glassy-liquid <glass-surface>, refracts the live map). */
export const BUBBLE_GLASS = { material: 'regular', appearance: 'dark', radius: '18', tint: 'rgba(22,22,24,0.62)', bezel: '14' } as const; // smoky dark grey; orange is the accent, not the glass

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) => {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

/** Imperative bubble for the 3D map (marker content must be plain DOM). Mirrors <SchematicBubble>. */
function buildBubble(p: BusinessProject, photo: string | undefined): HTMLDivElement {
  const status = projectStatus(p);
  const root = el('div', 'mcb');
  root.dataset.tone = status.tone;
  root.dataset.lifecycle = p.lifecycle;
  root.dataset.id = p.id;

  const glass = document.createElement('glass-surface');
  glass.className = 'mcb-glass';
  for (const [key, value] of Object.entries(BUBBLE_GLASS)) glass.setAttribute(key, value);

  const card = el('div', 'mcb-card');
  const media = el('span', 'mcb-photo');
  const img = el('img', '');
  img.alt = '';
  img.decoding = 'async';
  if (photo) img.src = photo;
  media.append(img);

  const body = el('div', 'mcb-body');
  const line = el('span', 'mcb-status');
  const dot = el('i', '');
  dot.setAttribute('aria-hidden', 'true');
  line.append(dot, document.createTextNode(status.label));
  body.append(el('span', 'mcb-name', p.name), line);
  if (p.lifecycle === 'active') {
    const bar = el('span', 'mcb-bar');
    const fill = el('b', '');
    fill.style.width = `${Math.max(0, Math.min(100, p.progressPercent))}%`;
    bar.append(fill);
    body.append(bar);
  }
  const more = el('span', 'mcb-more');
  more.append(el('span', 'mcb-k', 'Now'), el('span', 'mcb-v', p.currentTask), el('span', 'mcb-k', 'Next'),
    el('span', 'mcb-v', `${p.nextMilestone} · ${shortDay(p.nextMilestoneDate)}`));
  body.append(more);
  card.append(media, body);
  glass.append(card);
  root.append(glass, el('span', 'mcb-stem'), el('span', 'mcb-ring'));
  return root;
}

const shortDay = (iso: string) => {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

/** Same bubble in React for the offline schematic. */
function SchematicBubble({ p, photo, state, onSelect }: { p: BusinessProject; photo?: string; state: string; onSelect: () => void }) {
  const status = projectStatus(p);
  const [x, y] = p.anchor.schematicXY;
  return (
    <div className="mcb mcb-flat" data-id={p.id} data-tone={status.tone} data-lifecycle={p.lifecycle} data-state={state}
      style={{ left: `${x * 100}%`, top: `${y * 100}%` }} onClick={onSelect}>
      <GlassSurface className="mcb-glass" material="regular" appearance="dark" radius={18} bezel={14} tint={BUBBLE_GLASS.tint}>
        <div className="mcb-card">
          <span className="mcb-photo">{photo ? <img src={photo} alt="" decoding="async" /> : null}</span>
          <div className="mcb-body">
            <span className="mcb-name">{p.name}</span>
            <span className="mcb-status"><i aria-hidden="true" />{status.label}</span>
            {p.lifecycle === 'active' && <span className="mcb-bar"><b style={{ width: `${p.progressPercent}%` }} /></span>}
            <span className="mcb-more">
              <span className="mcb-k">Now</span><span className="mcb-v">{p.currentTask}</span>
              <span className="mcb-k">Next</span><span className="mcb-v">{p.nextMilestone} · {shortDay(p.nextMilestoneDate)}</span>
            </span>
          </div>
        </div>
      </GlassSurface>
      <span className="mcb-stem" /><span className="mcb-ring" />
    </div>
  );
}

type Props = { world: BusinessWorld; photos: Record<string, string>; voice?: { state: TestTimVoiceState; stop: () => void } };

export function JobsMap({ world, photos, voice }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<Map3D | null>(null);
  const markers = useRef(new Map<string, MarkerEntry>());
  const overview = useRef<Camera | null>(null);
  const flight = useRef(0);
  const revision = useRef(world.revision);
  const [mode, setMode] = useState<MapMode>('loading');
  const [steady, setSteady] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const selectedRef = useRef<string | null>(null);
  const modeRef = useRef<MapMode>('loading');
  modeRef.current = mode;
  // Focused project view (photo grows out of the bubble). Waiters let acks report what actually happened.
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<{ id: string; origin: Rect | null; phase: FocusPhase } | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const enterWaiter = useRef<(() => void) | null>(null);
  const exitWaiter = useRef<(() => void) | null>(null);
  // Portal lens (My Jobs / My Schedule / My Workforce) and the open project's detail context.
  const [lens, setLens] = useState<Lens>('jobs');
  const lensRef = useRef<Lens>('jobs');
  lensRef.current = lens;
  const [context, setContext] = useState<ProjectContext>('overview');
  const contextRef = useRef<ProjectContext>('overview');
  contextRef.current = context;

  const projects = world.projects;
  const visible = useMemo(() => projects.filter((p) => showByDefault(p) || revealed.has(p.id)), [projects, revealed]);
  const byId = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  // ── Mount the 3D map once ───────────────────────────────────────────────
  useEffect(() => {
    const el = host.current;
    const mapped = projects.filter(showByDefault).filter(isMapped);
    if (!el || mapped.length === 0) { setMode('schematic'); return; }
    let cancelled = false;
    let instance: Map3D | null = null;
    const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_BROWSER_KEY ?? '';

    (async () => {
      try {
        const google = await loadGoogleMaps({ apiKey, libraries: ['maps3d'] });
        const maps = (google as unknown as { maps: { importLibrary(name: string): Promise<unknown> } }).maps;
        const lib = (await maps.importLibrary('maps3d')) as Partial<Maps3dLibrary>;
        if (cancelled) return;
        if (!lib.Map3DElement || !lib.MarkerInteractiveElement) { setMode('schematic'); return; }

        const cam = overviewCamera(mapped.map((p) => ({ lat: p.anchor.lat, lng: p.anchor.lng })));
        overview.current = cam;
        instance = new lib.Map3DElement({
          ...cam,
          mode: 'SATELLITE',
          defaultUIHidden: true,
          description: 'Map of your active and upcoming job sites',
        });
        instance.className = 'mcm-map';
        instance.addEventListener('gmp-error', () => { if (!cancelled) setMode('schematic'); });

        // Perspective makes on-screen bubble positions unpredictable from lat/lng maths, so the first
        // steady frame is MEASURED: while any visible bubble pokes outside the stage, pull the camera
        // back 20% (instant, still hidden behind the fade) — at most 8 times — then reveal the map.
        let fitted = false;
        const fitToStage = async () => {
          const stage = el.closest('.mcs')?.getBoundingClientRect();
          if (!stage || !instance) return;
          const pad = 12;
          for (let i = 0; i < 8 && !cancelled; i += 1) { // up to ~4.3x: covers jobs across nearby counties
            const outside = [...markers.current.values()].some(({ marker, bubble }) => {
              if (marker.style.display === 'none') return false;
              const r = bubble.querySelector('.mcb-glass')?.getBoundingClientRect();
              return !!r && r.width > 0 && (r.left < stage.left + pad || r.right > stage.right - pad
                || r.top < stage.top + pad || r.bottom > stage.bottom - pad);
            });
            if (!outside || !overview.current) return;
            overview.current = widen(overview.current, 1.2);
            instance.flyCameraTo({ endCamera: overview.current, durationMillis: 0 });
            await new Promise((resolve) => window.setTimeout(resolve, 450));
          }
        };
        instance.addEventListener('gmp-steadychange', (event) => {
          if (!(event as Event & { isSteady?: boolean }).isSteady || fitted) return;
          fitted = true;
          void fitToStage().finally(() => { if (!cancelled) setSteady(true); });
        });
        // Manual takeover: a drag or wheel cancels any camera flight immediately.
        instance.addEventListener('pointerdown', () => { flight.current += 1; instance?.stopCameraAnimation(); });
        instance.addEventListener('wheel', () => { flight.current += 1; instance?.stopCameraAnimation(); }, { passive: true });

        for (const p of projects.filter(isMapped)) {
          const bubble = buildBubble(p, photosRef.current[p.heroAssetId]);
          const marker = new lib.MarkerInteractiveElement({
            position: { lat: p.anchor.lat, lng: p.anchor.lng },
            title: `${p.name}: ${projectStatus(p).label}`,
          });
          marker.append(bubble);
          marker.addEventListener('gmp-click', () => { void focusRef.current(p.id); });
          instance.append(marker);
          markers.current.set(p.id, { marker, bubble });
        }
        el.append(instance);
        map.current = instance;
        setMode('map');
        window.setTimeout(() => { if (!cancelled) setSteady(true); }, 6_000); // never trap behind a fade
      } catch {
        if (!cancelled) setMode('schematic');
      }
    })();

    return () => {
      cancelled = true;
      flight.current += 1;
      markers.current.clear();
      instance?.remove();
      map.current = null;
    };
  }, [projects]);

  // ── Photos arrive after the map; drop each into its bubble as it loads ──
  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(() => {
    for (const p of projects) {
      const img = markers.current.get(p.id)?.bubble.querySelector<HTMLImageElement>('.mcb-photo img');
      const url = photos[p.heroAssetId];
      if (img && url && img.src !== url) img.src = url;
    }
  }, [photos, projects, mode]);

  // ── Reflect selection + visibility on the map bubbles ──────────────────
  useEffect(() => {
    for (const [id, { marker, bubble }] of markers.current) {
      const shown = visible.some((p) => p.id === id);
      marker.style.display = shown ? '' : 'none';
      bubble.dataset.state = selectedId === id ? 'selected' : selectedId ? 'dimmed' : '';
      marker.style.zIndex = selectedId === id ? '2' : '1';
    }
  }, [selectedId, visible, mode]);

  const fly = useCallback((camera: Camera, durationMillis: number): Promise<'applied' | 'cancelled' | 'accepted'> => {
    const m = map.current;
    if (!m) return Promise.resolve('accepted');
    const token = ++flight.current;
    return new Promise((resolve) => {
      const done = (result: 'applied' | 'cancelled' | 'accepted') => {
        m.removeEventListener('gmp-animationend', onEnd);
        window.clearTimeout(timer);
        resolve(result);
      };
      const onEnd = () => done(token === flight.current ? 'applied' : 'cancelled');
      const timer = window.setTimeout(() => done(token === flight.current ? 'accepted' : 'cancelled'), durationMillis + ACK_GRACE_MS);
      m.addEventListener('gmp-animationend', onEnd);
      m.flyCameraTo({ endCamera: camera, durationMillis });
    });
  }, []);

  const ack = useCallback((status: CanvasAck['status'], code?: string): CanvasAck => ({
    status,
    revision: revision.current,
    selectedIds: selectedRef.current ? [selectedRef.current] : [],
    ...(code ? { code } : {}),
  }), []);

  /** The bubble's photo thumbnail, measured relative to the stage: the shared-layout source rect. */
  const photoOrigin = useCallback((id: string): Rect | null => {
    const base = root.current?.getBoundingClientRect();
    const bubble = markers.current.get(id)?.bubble ?? root.current?.querySelector(`.mcb-flat[data-id="${id}"]`);
    const thumb = bubble?.querySelector('.mcb-photo')?.getBoundingClientRect();
    if (!base || !thumb || thumb.width === 0) return null;
    return { left: thumb.left - base.left, top: thumb.top - base.top, width: thumb.width, height: thumb.height };
  }, []);

  const waitFor = (slot: React.MutableRefObject<(() => void) | null>, ms: number) =>
    new Promise<boolean>((resolve) => {
      const timer = window.setTimeout(() => { slot.current = null; resolve(false); }, ms);
      slot.current = () => { window.clearTimeout(timer); slot.current = null; resolve(true); };
    });

  const focus = useCallback(async (id: string, startContext: ProjectContext = 'overview'): Promise<CanvasAck> => {
    const p = byId.get(id);
    if (!p) return ack('rejected', 'UNKNOWN_TARGET');
    if (lensRef.current !== 'jobs') setLens('jobs');
    if (openRef.current?.id === id && openRef.current.phase === 'enter') {
      setContext(startContext);
      return ack('applied');
    }
    setContext(startContext);
    if (openRef.current) setOpen(null); // switching jobs: drop the old view instantly
    if (!showByDefault(p)) setRevealed((prev) => new Set(prev).add(id));
    selectedRef.current = id;
    setSelectedId(id);
    revision.current += 1;
    let flown: 'applied' | 'cancelled' | 'accepted' = 'applied';
    if (modeRef.current === 'map' && isMapped(p)) {
      flown = await fly({
        center: { lat: p.anchor.lat, lng: p.anchor.lng, altitude: 0 },
        range: FOCUS_RANGE_M,
        tilt: FOCUS_TILT,
        heading: map.current?.heading ?? 0,
      }, FOCUS_MS);
      if (flown === 'cancelled' || selectedRef.current !== id) return ack('cancelled');
    }
    setOpen({ id, origin: photoOrigin(id), phase: 'enter' });
    const entered = await waitFor(enterWaiter, 1_600);
    if (selectedRef.current !== id) return ack('cancelled');
    return ack(entered && flown === 'applied' ? 'applied' : 'accepted');
  }, [ack, byId, fly, photoOrigin]);

  const restore = useCallback(async (): Promise<CanvasAck> => {
    const current = openRef.current;
    if (current) {
      setOpen({ ...current, origin: photoOrigin(current.id), phase: 'exit' }); // collapse back into the bubble
      await waitFor(exitWaiter, 900);
      setOpen(null);
    }
    selectedRef.current = null;
    setSelectedId(null);
    setContext('overview');
    revision.current += 1;
    if (modeRef.current !== 'map' || !overview.current) return ack('applied');
    const result = await fly(overview.current, RESTORE_MS);
    return ack(result === 'applied' ? 'applied' : result === 'cancelled' ? 'cancelled' : 'accepted');
  }, [ack, fly, photoOrigin]);

  const focusRef = useRef(focus);
  focusRef.current = focus;

  const highlight = useCallback((id: string): CanvasAck => {
    const entry = markers.current.get(id);
    if (!byId.has(id)) return ack('rejected', 'UNKNOWN_TARGET');
    if (entry) {
      entry.bubble.dataset.pulse = 'true';
      window.setTimeout(() => { delete entry.bubble.dataset.pulse; }, 1600);
    }
    return ack('applied');
  }, [ack, byId]);

  // ── Escape returns to the overview ─────────────────────────────────────
  useEffect(() => {
    if (!selectedId && lens === 'jobs') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (selectedRef.current) void restore();
      else setLens('jobs');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lens, restore, selectedId]);

  const switchLens = useCallback(async (next: Lens): Promise<CanvasAck> => {
    if (openRef.current || selectedRef.current) await restore();
    setLens(next);
    revision.current += 1;
    return ack('applied');
  }, [ack, restore]);

  /** Show one project detail (voice: reveal / compare / present_evidence) — opens the project if needed. */
  const showContext = useCallback(async (projectId: string | null, next: ProjectContext): Promise<CanvasAck> => {
    const target = projectId ?? openRef.current?.id ?? selectedRef.current;
    if (!target) return ack('rejected', 'NO_PROJECT_OPEN');
    if (openRef.current?.id !== target) return focus(target, next);
    setContext(next);
    revision.current += 1;
    return ack('applied');
  }, [ack, focus]);

  // ── Canvas bridge: the same operations, driven by voice ────────────────
  useEffect(() => {
    if (mode === 'loading') return;
    const dispatch = async (command: CanvasCommand): Promise<CanvasAck> => {
      switch (command.action) {
        case 'focus':
        case 'camera_focus': return focus(command.targetId);
        case 'highlight': return highlight(command.targetId);
        case 'restore_view':
        case 'cancel': return restore();
        case 'set_lens': return switchLens(command.lens);
        case 'reveal': {
          const layer = LAYER_CONTEXT[command.layer];
          return layer ? showContext(null, layer) : ack('rejected', 'LAYER_NOT_AVAILABLE_YET');
        }
        case 'compare': {
          const quotes = world.quotes.filter((q) => command.targetIds.includes(q.id));
          if (quotes.length !== command.targetIds.length) return ack('rejected', 'COMPARE_SUPPORTS_QUOTES_ONLY');
          return showContext(quotes[0].projectId, 'materials');
        }
        case 'present_evidence': {
          const ev = world.evidence.find((e) => command.evidenceIds.includes(e.id));
          if (!ev) return ack('rejected', 'UNKNOWN_EVIDENCE');
          const owner = byId.has(ev.subjectId) ? ev.subjectId
            : world.orders.find((o) => o.id === ev.subjectId)?.projectId ?? world.quotes.find((q) => q.id === ev.subjectId)?.projectId ?? null;
          return owner ? showContext(owner, 'files') : ack('rejected', 'UNKNOWN_EVIDENCE');
        }
        default: return ack('rejected', 'NOT_SUPPORTED_YET');
      }
    };
    return registerCanvasBridge({
      context: async () => ({
        status: 'ok',
        view: openRef.current ? 'project' : modeRef.current === 'map' ? '3d_map' : 'offline_schematic',
        subjectId: selectedRef.current,
        lens: lensRef.current,
        projectDetail: openRef.current ? contextRef.current : null,
        revision: revision.current,
        visibleProjectIds: visible.map((p) => p.id),
      }),
      dispatch,
    });
  }, [ack, byId, focus, highlight, mode, restore, showContext, switchLens, visible, world]);

  const selected = selectedId ? byId.get(selectedId) ?? null : null;
  const mappedCount = visible.filter(isMapped).length;
  const openProject = open ? byId.get(open.id) ?? null : null;
  const insight = openProject
    ? projectInsight(openProject, { schedule: world.schedule, crews: world.crews, orders: world.orders, timezone: world.timezone })
    : null;

  return (
    <div ref={root} className="mcm" data-mode={mode} data-steady={steady} data-open={!!open} data-lens={lens}>
      <div ref={host} className="mcm-host" aria-hidden={mode !== 'map'} />

      {mode === 'schematic' && (
        <div className="mcm-schematic" role="img" aria-label="Offline map of job sites, approximate positions">
          {visible.map((p) => (
            <SchematicBubble
              key={p.id}
              p={p}
              photo={photos[p.heroAssetId]}
              state={selectedId === p.id ? 'selected' : selectedId ? 'dimmed' : ''}
              onSelect={() => { void focus(p.id); }}
            />
          ))}
          <span className="mcm-offline">Offline map · approximate positions</span>
        </div>
      )}

      {open && openProject && insight && (
        <ProjectFocus
          key={open.id}
          project={openProject}
          world={world}
          context={context}
          photo={photos[openProject.heroAssetId]}
          insight={insight}
          origin={open.origin}
          phase={open.phase}
          onEntered={() => enterWaiter.current?.()}
          onExited={() => exitWaiter.current?.()}
        />
      )}

      <AnimatePresence>
        {!open && lens !== 'jobs' && (
          <motion.div key={lens} className="mcl-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
            {lens === 'schedule'
              ? <ScheduleLens world={world} projects={visible} photos={photos} onOpen={(id) => { void focus(id, 'schedule'); }} />
              : <WorkforceLens world={world} projects={visible} photos={photos} onOpen={(id) => { void focus(id, 'crew'); }} />}
          </motion.div>
        )}
      </AnimatePresence>

      {open && open.phase === 'enter'
        ? <FloatingRemote mode="project" value={context} onChange={setContext} voice={voice} />
        : !selected && <FloatingRemote mode="portal" value={lens} onChange={(next) => { void switchLens(next); }} voice={voice} />}

      {selected && (
        <div className="mcm-back">
          <GlassButton size="small" appearance="dark" tint="rgba(204,85,0,0.18)" onClick={() => { void restore(); }} aria-label="Back to all jobs">
            <svg slot="icon" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            All jobs
          </GlassButton>
        </div>
      )}

      {/* Keyboard and screen-reader list of every visible job (the map is pointer-first). */}
      <nav className="mcm-list" aria-label="Jobs on the map">
        <ul>
          {visible.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => { void focus(p.id); }} aria-pressed={selectedId === p.id}>
                {p.name}: {projectStatus(p).label}{!isMapped(p) ? ' (no map location)' : ''}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <p className="mcs-sr" aria-live="polite">
        {selected ? `Showing ${selected.name}. ${projectStatus(selected).label}.${insight ? ` ${insight.text}` : ''} Press Escape for all jobs.`
          : mode === 'map' ? `${mappedCount} jobs on the map.` : ''}
      </p>
    </div>
  );
}
