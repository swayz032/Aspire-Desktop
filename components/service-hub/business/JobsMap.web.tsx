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
import { SupplierComparePanel, buildSupplierBubble, currentCamera, declutter } from './SupplierDiscovery.web';
import { fitCamera, fitsArea, planLifts, projectBoxes, type Anchored, type Box } from './mapProjection';
import { compareSupplierOptions } from './supplierOptions';
import { MorphLayer, collectMorphTargets, relRect, MORPH_S, MORPH_STAGGER_S, type Flight } from './MorphLayer.web';
import { SEVERITY, clusterRects } from './clustering';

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
// Google's fly animation ends ~2–3 s after a 1.1–1.2 s request (it streams imagery while flying);
// wait for the real gmp-animationend up to this bound before acking 'accepted' instead of 'applied'.
const ACK_GRACE_MS = 4000;
const FOCUS_RANGE_M = 650;
const FOCUS_TILT = 62;

type MappedProject = BusinessProject & { anchor: { geocodeState: 'resolved'; lat: number; lng: number } };
const isMapped = (p: BusinessProject): p is MappedProject =>
  p.anchor.geocodeState === 'resolved';
const showByDefault = (p: BusinessProject) => p.lifecycle !== 'completed';

/**
 * Google's 3D marker layer hides (visibility: hidden) the content of markers it considers off-screen and
 * stops updating their transform, so their DOM rect goes stale. Only trust rects of visible content.
 */
const isOnScreen = (bubble: HTMLElement | null | undefined): bubble is HTMLElement =>
  !!bubble && getComputedStyle(bubble).visibility !== 'hidden';
const nextFrame = () => new Promise<void>((r) => window.requestAnimationFrame(() => window.requestAnimationFrame(() => r())));

/** Typical card boxes relative to their ground ring (measured 2026-11-30), used until a card is laid out. */
const PROJECT_CARD: Box = { left: -152, top: -134, right: 152, bottom: -27 };
const SUPPLIER_CARD: Box = { left: -113, top: -104, right: 113, bottom: -22 };

/**
 * A bubble's card box relative to its ground ring. Valid even while Google hides the marker: layout is
 * kept, only the position goes stale — and card and ring go stale together.
 */
function anchorBox(bubble: HTMLElement | null, fallback: Box): Box {
  const ring = bubble?.querySelector('.mcb-ring, .msb-ring')?.getBoundingClientRect();
  const card = bubble?.querySelector('.mcb-glass, .msb-glass')?.getBoundingClientRect();
  if (!ring || !card || card.width === 0 || ring.width === 0) return fallback;
  const cx = ring.left + ring.width / 2;
  const cy = ring.top + ring.height / 2;
  return { left: card.left - cx, top: card.top - cy, right: card.right - cx, bottom: card.bottom - cy };
}

/** A lens change while a job is open shows THAT job's view of the lens (one entity across views, V1.2 MC-44). */
const LENS_CONTEXT: Record<Lens, ProjectContext> = { jobs: 'overview', schedule: 'schedule', workforce: 'crew' };

/** CanvasScript reveal layers → project detail contexts (routes/weather have no data yet). */
const LAYER_CONTEXT: Partial<Record<string, ProjectContext>> = {
  progress: 'overview', people: 'crew', equipment: 'crew', schedule: 'schedule',
  materials: 'materials', budget: 'money', evidence: 'files',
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
  glass.dataset.morphId = p.id;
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

/** Cluster bubble: up to three photos, the count, and the most urgent member's status. */
/**
 * Cluster face, shown INSIDE the most urgent member's own marker (the lead). Google's 3D marker layer does
 * not reliably paint markers added or removed after load (verified 2026-11-30: a freshly appended cluster
 * marker reported visible but was never drawn), so clustering never adds or removes markers.
 */
function buildClusterFace(members: BusinessProject[], worst: BusinessProject, photos: Record<string, string>): HTMLElement {
  const glass = document.createElement('glass-surface');
  glass.className = 'mcc-glass';
  for (const [key, value] of Object.entries(BUBBLE_GLASS)) glass.setAttribute(key, value);
  const card = el('div', 'mcc-card');
  const stack = el('span', 'mcc-stack');
  members.slice(0, 3).forEach((p) => {
    const ph = el('span', 'mcc-photo');
    const url = photos[p.heroAssetId];
    if (url) { const img = el('img', ''); img.src = url; img.alt = ''; ph.append(img); }
    stack.append(ph);
  });
  const body = el('div', 'mcb-body');
  const line = el('span', 'mcb-status');
  const dot = el('i', '');
  dot.setAttribute('aria-hidden', 'true');
  line.append(dot, document.createTextNode(`${worst.name}${members.length > 1 ? ` +${members.length - 1}` : ''}`));
  body.append(el('span', 'mcb-name', `${members.length} jobs`), line);
  card.append(stack, body);
  glass.append(card);
  return glass;
}

/** Same bubble in React for the offline schematic. */
function SchematicBubble({ p, photo, state, onSelect }: { p: BusinessProject; photo?: string; state: string; onSelect: () => void }) {
  const status = projectStatus(p);
  const [x, y] = p.anchor.schematicXY;
  return (
    <div className="mcb mcb-flat" data-id={p.id} data-tone={status.tone} data-lifecycle={p.lifecycle} data-state={state}
      style={{ left: `${x * 100}%`, top: `${y * 100}%` }} onClick={onSelect}>
      <GlassSurface className="mcb-glass" data-morph-id={p.id} material="regular" appearance="dark" radius={18} bezel={14} tint={BUBBLE_GLASS.tint}>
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
  // Spatial Discovery: a project's supplier options on the map (+ compare panel).
  const libRef = useRef<Maps3dLibrary | null>(null);
  const [discover, setDiscover] = useState<{ projectId: string; highlight: string[] } | null>(null);
  const discoverRef = useRef(discover);
  discoverRef.current = discover;
  const supplierMarkers = useRef<HTMLElement[]>([]);
  const [hoverOption, setHoverOption] = useState<string | null>(null);
  // Lens morph proxies + map clusters.
  const [flights, setFlights] = useState<Flight[] | null>(null);
  const morphDone = useRef<(() => void) | null>(null);
  /** Cluster lead id → its members (lead first). Members other than the lead hide their card. */
  const clusterLeads = useRef(new Map<string, MappedProject[]>());
  const zoomToClusterRef = useRef<(members: MappedProject[]) => void>(() => {});
  const reclusterRef = useRef<() => void>(() => {});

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
    let reclusterTimer = 0;
    const apiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_BROWSER_KEY ?? '';

    (async () => {
      try {
        const google = await loadGoogleMaps({ apiKey, libraries: ['maps3d'] });
        const maps = (google as unknown as { maps: { importLibrary(name: string): Promise<unknown> } }).maps;
        const lib = (await maps.importLibrary('maps3d')) as Partial<Maps3dLibrary>;
        if (cancelled) return;
        if (!lib.Map3DElement || !lib.MarkerInteractiveElement) { setMode('schematic'); return; }
        libRef.current = lib as Maps3dLibrary;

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

        // The first steady frame is MEASURED (Google's real terrain + marker layout): while any visible
        // bubble pokes outside the stage, pull the camera back 20% (instant, still hidden behind the
        // fade) — at most 8 times — then reveal the map.
        let fitted = false;
        const fitToStage = async () => {
          const stage = el.closest('.mcs')?.getBoundingClientRect();
          if (!stage || !instance) return;
          const pad = 12;
          for (let i = 0; i < 8 && !cancelled; i += 1) { // up to ~4.3x: covers jobs across nearby counties
            const outside = [...markers.current.values()].some(({ marker, bubble }) => {
              if (bubble.dataset.hidden === 'true' || bubble.dataset.clustered === 'true') return false;
              if (!isOnScreen(bubble)) return true; // Google hid it: it is off-screen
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
          if (!(event as Event & { isSteady?: boolean }).isSteady) return;
          if (fitted) { reclusterRef.current(); return; }
          fitted = true;
          void fitToStage().finally(() => { if (!cancelled) { setSteady(true); reclusterRef.current(); } });
        });
        // Google fires gmp-steadychange for tile loading, NOT for camera moves (verified 2026-11-30), so
        // re-cluster on the camera-change events, debounced until the camera has stopped moving.
        const scheduleRecluster = () => {
          window.clearTimeout(reclusterTimer);
          reclusterTimer = window.setTimeout(() => { if (!cancelled && fitted) reclusterRef.current(); }, 240);
        };
        for (const type of ['gmp-rangechange', 'gmp-centerchange', 'gmp-tiltchange', 'gmp-headingchange']) {
          instance.addEventListener(type, scheduleRecluster);
        }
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
          marker.addEventListener('gmp-click', () => {
            const members = clusterLeads.current.get(p.id);
            if (members) zoomToClusterRef.current(members);
            else void focusRef.current(p.id);
          });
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
      window.clearTimeout(reclusterTimer);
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
      const shown = discover ? id === discover.projectId : visible.some((p) => p.id === id);
      // Never hide the marker element itself: Google's 3D marker layer then draws other markers'
      // content at its position. Hide the card inside the marker instead.
      bubble.dataset.hidden = String(!shown);
      bubble.dataset.state = selectedId === id ? 'selected' : selectedId ? 'dimmed' : '';
      marker.style.zIndex = selectedId === id ? '2' : '1';
    }
  }, [selectedId, visible, mode, discover]);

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
    if (discoverRef.current) setDiscover(null);
    if (openRef.current?.id === id && openRef.current.phase === 'enter') {
      contextRef.current = startContext; // context reads match the ack, not the next render
      setContext(startContext);
      return ack('applied');
    }
    contextRef.current = startContext;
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
    if (discoverRef.current) setDiscover(null);
    const current = openRef.current;
    if (current) {
      setOpen({ ...current, origin: photoOrigin(current.id), phase: 'exit' }); // collapse back into the bubble
      await waitFor(exitWaiter, 900);
      setOpen(null);
    }
    selectedRef.current = null;
    setSelectedId(null);
    contextRef.current = 'overview';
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

  /** Show a project's supplier options on the map (from the Materials tab, or Tim: reveal suppliers / compare quotes). */
  const enterDiscover = useCallback(async (projectId: string, highlight: string[] = []): Promise<CanvasAck> => {
    const p = byId.get(projectId);
    const comparison = p ? compareSupplierOptions(world, projectId) : null;
    if (!p || !comparison) return ack('rejected', 'NO_SUPPLIER_OPTIONS');
    if (lensRef.current !== 'jobs') setLens('jobs');
    const current = openRef.current;
    if (current) {
      setOpen({ ...current, origin: photoOrigin(current.id), phase: 'exit' });
      await waitFor(exitWaiter, 900);
      setOpen(null);
    }
    selectedRef.current = projectId;
    setSelectedId(projectId);
    setDiscover({ projectId, highlight });
    revision.current += 1;
    if (modeRef.current !== 'map' || !isMapped(p)) return ack('applied');
    const points = [{ lat: p.anchor.lat, lng: p.anchor.lng }];
    for (const o of comparison.options) {
      const v = world.suppliers.find((x) => x.id === o.supplierId);
      if (v && v.anchor.geocodeState === 'resolved') points.push({ lat: v.anchor.lat, lng: v.anchor.lng });
    }
    // Solve the framing BEFORE flying (mapProjection): the project and every supplier card, at their
    // measured sizes, land on screen clear of the compare panel, the back button and the remote —
    // one smooth flight. Close cards are planned with their lifted stems so they still fit.
    declutter([], true);
    const expected = points.length - 1;
    for (let i = 0; i < 6 && (supplierMarkers.current.length < expected || !root.current?.querySelector('.msc')); i += 1) await nextFrame();
    if (discoverRef.current?.projectId !== projectId) return ack('cancelled');
    const host = root.current;
    const live = map.current ? currentCamera(map.current) : null;
    if (!host || !live) return ack('failed', 'MAP_UNAVAILABLE');
    const vp = { width: host.clientWidth, height: host.clientHeight };
    const panel = host.querySelector<HTMLElement>('.msc');
    const area: Box = { left: (panel ? panel.offsetLeft + panel.offsetWidth : 0) + 28, top: 64, right: vp.width - 28, bottom: vp.height - 100 };
    const projectBubble = markers.current.get(projectId)?.bubble ?? null;
    const supplierBubble = (optionId: string) =>
      supplierMarkers.current.map((m) => m.querySelector<HTMLElement>('.msb')).find((b) => b?.dataset.id === optionId) ?? null;
    const placed: Array<{ bubble: HTMLElement | null; item: Anchored }> = [
      { bubble: projectBubble, item: { point: points[0], box: anchorBox(projectBubble, PROJECT_CARD) } },
    ];
    for (const o of comparison.options) {
      const v = world.suppliers.find((x) => x.id === o.supplierId);
      if (!v || v.anchor.geocodeState !== 'resolved') continue;
      const bubble = supplierBubble(o.id);
      placed.push({ bubble, item: { point: { lat: v.anchor.lat, lng: v.anchor.lng }, box: anchorBox(bubble, SUPPLIER_CARD) } });
    }
    const base = placed.map((x) => x.item);
    let items = base;
    let target = fitCamera({ ...overviewCamera(points), heading: live.heading }, items, area, vp);
    for (let pass = 0; pass < 2; pass += 1) {
      const boxes = projectBoxes(target, base, vp);
      if (boxes.some((b) => b === null)) break;
      const lifts = planLifts(boxes as Box[]);
      if (lifts.every((l) => l === 0)) break;
      items = base.map((it, i) => ({ ...it, box: { ...it.box, top: it.box.top - lifts[i], bottom: it.box.bottom - lifts[i] } }));
      target = fitCamera(target, items, area, vp);
    }
    let result: 'applied' | 'cancelled' | 'accepted' = await fly(target, FOCUS_MS);
    if (result === 'cancelled' || discoverRef.current?.projectId !== projectId) return ack('cancelled');
    // Safety net (terrain, late layout): one measured re-solve from where the camera really is.
    await nextFrame();
    const bubbles = placed.map((x) => x.bubble).filter((b): b is HTMLElement => !!b);
    const hostRect = host.getBoundingClientRect();
    const actual = bubbles.map((b) => {
      if (!isOnScreen(b)) return null;
      const r = b.querySelector('.mcb-glass, .msb-glass')?.getBoundingClientRect();
      return r ? { left: r.left - hostRect.left, top: r.top - hostRect.top, right: r.right - hostRect.left, bottom: r.bottom - hostRect.top } : null;
    });
    const settledCam = map.current ? currentCamera(map.current) : null;
    if (!fitsArea(actual, area, 6) && settledCam) {
      result = await fly(fitCamera(settledCam, items, area, vp), 600);
      if (discoverRef.current?.projectId !== projectId) return ack('cancelled');
      await nextFrame();
    }
    declutter(bubbles);
    return ack(result === 'applied' ? 'applied' : result === 'cancelled' ? 'cancelled' : 'accepted');
  }, [ack, byId, fly, photoOrigin, world]);

  /** Leave discovery; by default back into the project's Materials tab. */
  const exitDiscover = useCallback(async (next: ProjectContext = 'materials'): Promise<CanvasAck> => {
    const d = discoverRef.current;
    if (!d) return ack('applied');
    declutter([], true);
    setDiscover(null);
    return focus(d.projectId, next);
  }, [ack, focus]);

  // Supplier bubbles live only while discovering (map mode).
  useEffect(() => {
    const instance = map.current;
    const lib = libRef.current;
    if (!discover || !instance || !lib || mode !== 'map') return;
    const comparison = compareSupplierOptions(world, discover.projectId);
    if (!comparison) return;
    const created: HTMLElement[] = [];
    for (const o of comparison.options) {
      const v = world.suppliers.find((x) => x.id === o.supplierId);
      if (!v || v.anchor.geocodeState !== 'resolved') continue;
      const marker = new lib.MarkerInteractiveElement({
        position: { lat: v.anchor.lat, lng: v.anchor.lng },
        title: `${v.name}: ${o.kind === 'current' ? 'current order' : 'alternative'}, ${o.beforeNeed ? 'in time' : 'too late'}`,
      });
      marker.append(buildSupplierBubble(o, world.timezone, o.id === comparison.bestId));
      marker.addEventListener('gmp-click', () => setHoverOption(o.id));
      instance.append(marker);
      created.push(marker);
    }
    supplierMarkers.current = created;
    return () => { created.forEach((m) => m.remove()); supplierMarkers.current = []; };
  }, [discover, mode, world]);

  // Panel ↔ map: hovering an option lifts its supplier bubble (and highlighted quotes from Tim stay lit).
  useEffect(() => {
    const lit = new Set([...(discover?.highlight ?? []), ...(hoverOption ? [hoverOption] : [])]);
    for (const m of supplierMarkers.current) {
      const b = m.querySelector<HTMLElement>('.msb');
      if (b) b.dataset.hover = String(lit.has(b.dataset.id ?? ''));
      // Only a live hover floats a card to the front; Tim's highlight is a style, and everything else
      // keeps declutter's depth order (so lifted stems never cross a card's face).
      m.style.zIndex = b && hoverOption && b.dataset.id === hoverOption ? '40' : (m.dataset.depthZ ?? '1');
    }
  }, [discover, hoverOption]);

  // ── Escape returns to the overview ─────────────────────────────────────
  useEffect(() => {
    if (!selectedId && lens === 'jobs') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (discoverRef.current) void exitDiscover();
      else if (selectedRef.current) void restore();
      else setLens('jobs');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [exitDiscover, lens, restore, selectedId]);

  /** Where each lens's job objects live (map bubbles, or the lens board). */
  const lensScope = (l: Lens): ParentNode | null =>
    l === 'jobs'
      ? root.current?.querySelector(modeRef.current === 'map' ? '.mcm-host' : '.mcm-schematic') ?? null
      : root.current?.querySelector(`.mcl-wrap[data-lens="${l}"]`) ?? null;

  const switchLens = useCallback(async (next: Lens): Promise<CanvasAck> => {
    if (openRef.current) {
      const view = LENS_CONTEXT[next];
      contextRef.current = view;
      setContext(view);
      revision.current += 1;
      return ack('applied');
    }
    if (selectedRef.current) await restore();
    const from = lensRef.current;
    if (from === next) return ack('applied');
    const base = root.current?.getBoundingClientRect();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sources = !base || reduce ? new Map<string, HTMLElement>() : collectMorphTargets(lensScope(from));
    const fromRects = [...sources].map(([id, node]) => [id, relRect(node.getBoundingClientRect(), base!)] as const);
    setLens(next);
    revision.current += 1;
    if (!fromRects.length || !base) return ack('applied');
    // Let the next lens render and settle its first frame, then measure the real targets.
    await new Promise((r) => window.setTimeout(r, 140));
    const targets = collectMorphTargets(lensScope(next));
    const planned: Flight[] = [];
    for (const [id, rect] of fromRects) {
      const target = targets.get(id);
      const p = byId.get(id);
      if (!target || !p) continue;
      planned.push({ id, name: p.name, tone: projectStatus(p).tone, photo: photosRef.current[p.heroAssetId], from: rect, to: relRect(target.getBoundingClientRect(), root.current!.getBoundingClientRect()) });
    }
    if (!planned.length) return ack('applied');
    planned.forEach((f) => { const t = targets.get(f.id)!; t.style.opacity = '0'; });
    setFlights(planned);
    await waitFor(morphDone, (MORPH_S + planned.length * MORPH_STAGGER_S) * 1000 + 600);
    planned.forEach((f) => {
      const t = targets.get(f.id)!;
      t.style.transition = 'opacity 160ms ease';
      t.style.opacity = '';
      window.setTimeout(() => { t.style.transition = ''; }, 200);
    });
    setFlights(null);
    return ack('applied');
  }, [ack, byId, restore]);

  // ── Clustering: overlapping bubbles merge (count + most urgent status); zoom splits them ──
  const clearClusters = useCallback(() => {
    for (const [id, { marker, bubble }] of markers.current) {
      delete bubble.dataset.clustered;
      if (bubble.dataset.clusterLead) {
        delete bubble.dataset.clusterLead;
        bubble.querySelector(':scope > .mcc-glass')?.remove();
        const p = byId.get(id);
        if (p) (marker as HTMLElement & { title: string }).title = `${p.name}: ${projectStatus(p).label}`;
      }
    }
    clusterLeads.current.clear();
  }, [byId]);

  /** Zoom until the members' own cards fit side by side (solved, one flight) — the cluster splits. */
  const zoomToCluster = useCallback((members: MappedProject[]) => {
    const host = root.current;
    const live = map.current ? currentCamera(map.current) : null;
    const pts = members.map((p) => ({ lat: p.anchor.lat, lng: p.anchor.lng }));
    if (!host || !live) { void fly(widen(overviewCamera(pts), 1.15), FOCUS_MS); return; }
    const vp = { width: host.clientWidth, height: host.clientHeight };
    const items = members.map((p) => ({ point: { lat: p.anchor.lat, lng: p.anchor.lng }, box: PROJECT_CARD }));
    void fly(fitCamera({ ...overviewCamera(pts), heading: live.heading }, items, { left: 28, top: 28, right: vp.width - 28, bottom: vp.height - 100 }, vp, 0.8), FOCUS_MS);
  }, [fly]);
  zoomToClusterRef.current = zoomToCluster;

  const recluster = useCallback(() => {
    const instance = map.current;
    clearClusters();
    if (!instance || modeRef.current !== 'map' || lensRef.current !== 'jobs' || selectedRef.current || discoverRef.current) return;
    // Cluster on PROJECTED boxes (camera maths + each card's measured offset), not live DOM rects:
    // Google updates marker positions/visibility a beat after it reports steady, so DOM rects can be
    // stale and miss overlaps. Cards projected fully off the stage are left out.
    const host = root.current;
    const cam = currentCamera(instance);
    if (!host || !cam) return;
    const vp = { width: host.clientWidth, height: host.clientHeight };
    const items = [...markers.current.entries()]
      .filter(([, { bubble }]) => bubble.dataset.hidden !== 'true')
      .map(([id, { bubble }]) => {
        const p = byId.get(id);
        if (!p || !isMapped(p)) return null;
        const [rect] = projectBoxes(cam, [{ point: { lat: p.anchor.lat, lng: p.anchor.lng }, box: anchorBox(bubble, PROJECT_CARD) }], vp);
        if (!rect || rect.right < 0 || rect.left > vp.width || rect.bottom < 0 || rect.top > vp.height) return null;
        return { id, rect, severity: SEVERITY[projectStatus(p).tone] ?? 0 };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    for (const group of clusterRects(items, 6).filter((g) => g.ids.length > 1)) {
      const members = group.ids.map((id) => byId.get(id)!).filter(isMapped);
      if (members.length < 2) continue;
      const ranked = [...members].sort((a, b) => (SEVERITY[projectStatus(b).tone] ?? 0) - (SEVERITY[projectStatus(a).tone] ?? 0));
      const lead = markers.current.get(ranked[0].id);
      if (!lead) continue;
      ranked.slice(1).forEach((p) => { const m = markers.current.get(p.id); if (m) m.bubble.dataset.clustered = 'true'; });
      lead.bubble.insertBefore(buildClusterFace(ranked, ranked[0], photosRef.current), lead.bubble.querySelector(':scope > .mcb-stem'));
      lead.bubble.dataset.clusterLead = 'true';
      (lead.marker as HTMLElement & { title: string }).title = `${members.length} jobs: ${ranked.map((p) => p.name).join(', ')}. Select to zoom in.`;
      clusterLeads.current.set(ranked[0].id, ranked);
    }
  }, [byId, clearClusters]);
  reclusterRef.current = recluster;

  useEffect(() => {
    if (mode !== 'map' || !steady) return;
    if (lens !== 'jobs' || selectedId || discover) clearClusters();
    else recluster();
  }, [clearClusters, discover, lens, mode, recluster, selectedId, steady]);

  /** Show one project detail (voice: reveal / compare / present_evidence) — opens the project if needed. */
  const showContext = useCallback(async (projectId: string | null, next: ProjectContext): Promise<CanvasAck> => {
    const target = projectId ?? openRef.current?.id ?? selectedRef.current;
    if (!target) return ack('rejected', 'NO_PROJECT_OPEN');
    if (openRef.current?.id !== target) return focus(target, next);
    contextRef.current = next;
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
        case 'camera_focus': {
          if (!command.layer) return focus(command.targetId);
          if (command.layer === 'suppliers') return byId.has(command.targetId) ? enterDiscover(command.targetId) : ack('rejected', 'UNKNOWN_TARGET');
          const at = LAYER_CONTEXT[command.layer];
          return at ? showContext(command.targetId, at) : ack('rejected', 'LAYER_NOT_AVAILABLE_YET');
        }
        case 'highlight': return highlight(command.targetId);
        case 'restore_view':
        case 'cancel': return restore();
        case 'set_lens': return switchLens(command.lens);
        case 'reveal': {
          if (command.targetId && !byId.has(command.targetId)) return ack('rejected', 'UNKNOWN_TARGET');
          if (command.layer === 'suppliers') {
            const target = command.targetId ?? openRef.current?.id ?? selectedRef.current
              ?? world.orders.find((o) => o.status === 'delayed')?.projectId ?? null;
            return target ? enterDiscover(target) : ack('rejected', 'NO_PROJECT_OPEN');
          }
          const layer = LAYER_CONTEXT[command.layer];
          return layer ? showContext(command.targetId ?? null, layer) : ack('rejected', 'LAYER_NOT_AVAILABLE_YET');
        }
        case 'compare': {
          const quotes = world.quotes.filter((q) => command.targetIds.includes(q.id));
          if (quotes.length !== command.targetIds.length) return ack('rejected', 'COMPARE_SUPPORTS_QUOTES_ONLY');
          return enterDiscover(quotes[0].projectId, quotes.map((q) => q.id));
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
        view: discoverRef.current ? 'supplier_options' : openRef.current ? 'project' : modeRef.current === 'map' ? '3d_map' : 'offline_schematic',
        subjectId: selectedRef.current,
        lens: lensRef.current,
        projectDetail: openRef.current ? contextRef.current : null,
        revision: revision.current,
        visibleProjectIds: visible.map((p) => p.id),
      }),
      dispatch,
    });
  }, [ack, byId, enterDiscover, focus, highlight, mode, restore, showContext, switchLens, visible, world]);

  const selected = selectedId ? byId.get(selectedId) ?? null : null;
  const mappedCount = visible.filter(isMapped).length;
  const openProject = open ? byId.get(open.id) ?? null : null;
  const insight = openProject
    ? projectInsight(openProject, { schedule: world.schedule, crews: world.crews, orders: world.orders, timezone: world.timezone })
    : null;
  const comparison = discover ? compareSupplierOptions(world, discover.projectId) : null;
  const discoverProject = discover ? byId.get(discover.projectId) ?? null : null;

  return (
    <div ref={root} className="mcm" data-mode={mode} data-steady={steady} data-open={!!open} data-lens={lens} data-discover={!!discover}>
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
          onCompareSuppliers={(id) => { void enterDiscover(id); }}
        />
      )}

      <AnimatePresence>
        {discover && comparison && discoverProject && (
          <SupplierComparePanel
            key={discover.projectId}
            comparison={comparison}
            projectName={discoverProject.name}
            tz={world.timezone}
            highlightIds={[...discover.highlight, ...(hoverOption ? [hoverOption] : [])]}
            onHover={setHoverOption}
          />
        )}
      </AnimatePresence>

      {flights && <MorphLayer flights={flights} onDone={() => morphDone.current?.()} />}

      <AnimatePresence>
        {!open && lens !== 'jobs' && (
          <motion.div key={lens} className="mcl-wrap" data-lens={lens} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
            {lens === 'schedule'
              ? <ScheduleLens world={world} projects={visible} photos={photos} onOpen={(id) => { void focus(id, 'schedule'); }} />
              : <WorkforceLens world={world} projects={visible} photos={photos} onOpen={(id) => { void focus(id, 'crew'); }} />}
          </motion.div>
        )}
      </AnimatePresence>

      {discover
        ? <FloatingRemote mode="project" value="materials" onChange={(next) => { void exitDiscover(next); }} voice={voice} />
        : open && open.phase === 'enter'
        ? <FloatingRemote mode="project" value={context} onChange={setContext} voice={voice} />
        : !selected && <FloatingRemote mode="portal" value={lens} onChange={(next) => { void switchLens(next); }} voice={voice} />}

      {selected && (
        <div className="mcm-back">
          <GlassButton size="small" appearance="dark" tint="rgba(204,85,0,0.18)"
            onClick={() => { void (discover ? exitDiscover() : restore()); }}
            aria-label={discover && discoverProject ? `Back to ${discoverProject.name}` : 'Back to all jobs'}>
            <svg slot="icon" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            {discover && discoverProject ? discoverProject.name : 'All jobs'}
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
        {discover && comparison && discoverProject
          ? `Supplier options for ${discoverProject.name}: ${comparison.options.length} ways to get the ${comparison.material.toLowerCase()}. Press Escape to go back.`
          : selected ? `Showing ${selected.name}. ${projectStatus(selected).label}.${insight ? ` ${insight.text}` : ''} Press Escape for all jobs.`
          : mode === 'map' ? `${mappedCount} jobs on the map.` : ''}
      </p>
    </div>
  );
}
