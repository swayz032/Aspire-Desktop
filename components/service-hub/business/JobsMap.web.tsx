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
import { emitOwnerAction, registerCanvasBridge, type CanvasAck, type CanvasCommand } from '@/lib/magicCanvas/canvasBridge';
import { projectStatus, type BusinessProject, type BusinessWorld } from './businessWorld';
import { overviewCamera, widen, type Camera } from './mapCamera';
import { ProjectFocus, type FocusPhase, type Rect } from './ProjectFocus.web';
import { atmosphereFor, type AtmosphereId, type ExploreMode } from './atmosphere';
import { composeScene, visualOptions, type SceneRequest } from './composition/director';
import { recipeFor, type Movement } from './composition/recipes';
import { hash32, pickPresentation, type PresentationId } from './presentations/presentationRegistry';
import { pickEntrance, type EntranceId } from './entrances/entranceRegistry';
import { ProgressiveFluxLoader } from '@/components/ui/ProgressiveFluxLoader.web';
import { LENS_CONTEXT, routeGuidedCommand, routeSceneSignal, type GuidedRoute, type GuidedState } from './composition/guidedRoute';
import { SceneComposer } from './composition/SceneComposer.web';
import { loadApprovedTitleEffects, pickTitleEffect, type TitleEffectChoice, type TitleEffectId } from './composition/titleEffects';
import { hasWebGL2 } from '@/components/ui/titles/liquidTitle';
import type { CompositionPlan } from '@/lib/magicCanvas/composition';
import { projectInsight } from './projectInsight';
import { AnimatePresence, motion } from 'motion/react';
import { FloatingRemote, type Lens } from './FloatingRemote.web';
import { OperationsOverview } from './OperationsOverview.web';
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

/**
 * Composed-scene intent → the job tab it belongs to. While a scene is open the remote shows that job's tabs with this
 * one selected (VD-09 D13); a tab click closes the scene and opens the tab, exactly like a manual click.
 * Composed scenes always use the plain stage — one visual language (VD-09 D8, founder: "fix all this").
 */
/** Plain names for owner notes to Tim ("The owner is looking at the Money tab for Premier Warehouse."). */
const TAB_NAME: Record<ProjectContext, string> = { overview: 'Overview', crew: 'Crew', schedule: 'Schedule', materials: 'Materials', money: 'Money', files: 'Files' };
const LENS_NAME: Record<Lens, string> = { jobs: 'My Jobs', schedule: 'My Schedule', workforce: 'My Workforce' };

const SCENE_TAB: Record<SceneRequest['intent'], ProjectContext> = {
  cost_composition: 'money', compare_outcomes: 'materials', time_dependency: 'schedule', evidence: 'files', workforce_move: 'crew',
  project_history: 'overview',
};

/** Real phases of the map coming up (Progressive Flux Loader #14831): no percentages, no timers. */
const MAP_PHASES = [{ key: 'load', label: 'Loading the map' }, { key: 'frame', label: 'Framing your jobs' }] as const;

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

type Props = { world: BusinessWorld; photos: Record<string, string>; voice?: { state: TestTimVoiceState; stop: () => void }; operationsReview?: boolean };

export function JobsMap({ world, photos, voice, operationsReview = false }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<Map3D | null>(null);
  const markers = useRef(new Map<string, MarkerEntry>());
  const overview = useRef<Camera | null>(null);
  const flight = useRef(0);
  const revision = useRef(world.revision);
  const [mode, setMode] = useState<MapMode>(operationsReview ? 'schematic' : 'loading');
  const [steady, setSteady] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const selectedRef = useRef<string | null>(null);
  const modeRef = useRef<MapMode>('loading');
  modeRef.current = mode;
  // Focused project view (photo grows out of the bubble). Waiters let acks report what actually happened.
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<{ id: string; origin: Rect | null; phase: FocusPhase; atmosphere: AtmosphereId; entrance: EntranceId } | null>(null);
  /** A composed scene (Visual Direction Kit) shown over the current view — ONLY for Tim's guided commands. */
  const [composed, setComposed] = useState<{ plan: CompositionPlan; request: SceneRequest; titleEffect: TitleEffectChoice; titleKey: string; presentation: PresentationId; recipe: Movement[]; beat: number } | null>(null);
  /** Choreography Director memory: recent presentations / visuals / entrances (never the same one twice in a row). */
  const recentPresentations = useRef<PresentationId[]>([]);
  const recentVisuals = useRef<string[]>([]);
  const recentEntrances = useRef<EntranceId[]>([]);
  const composedRef = useRef<typeof composed>(null);
  /** Guided atmospheres used recently — the Director avoids repeating the last one. */
  const recentAtmospheres = useRef<AtmosphereId[]>([]);
  /** Title effects used on recent guided scenes (the Director never repeats the last one). */
  const recentTitles = useRef<TitleEffectId[]>([]);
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

  /** Close a composed scene; the view underneath (map or job) is exactly what was there before. */
  const closeComposed = useCallback(() => {
    if (!composedRef.current) return;
    composedRef.current = null;
    setComposed(null);
    revision.current += 1;
  }, []);

  /** The scene's Back button: close it and hand keyboard focus to the canvas remote (never lose focus to <body>). */
  const backFromScene = useCallback(() => {
    if (composedRef.current) emitOwnerAction(`The owner closed the ${composedRef.current.plan.scene} view.`);
    closeComposed();
    window.requestAnimationFrame(() => root.current?.querySelector<HTMLElement>('.mcr-track button')?.focus({ preventScroll: true }));
  }, [closeComposed]);

  /** Guided only: Director → mandatory quality gate → one renderer. null = gate refused (caller shows the approved fallback). */
  const showComposed = useCallback((request: SceneRequest): CanvasAck | null => {
    const width = root.current?.getBoundingClientRect().width ?? 1440;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const titleSeed = `${request.intent}:${request.projectId}`;
    // Same facts, another visual (e.g. the delay as dates or as cause and effect): primary first, never twice in a row.
    const options = visualOptions(world, request);
    const lastVisual = recentVisuals.current[recentVisuals.current.length - 1];
    const fresh = options.filter((v) => v !== lastVisual);
    const visual = options.length === 0 ? undefined
      : lastVisual === undefined ? options[0] : (fresh.length ? fresh : options)[hash32(`visual|${titleSeed}|${revision.current}`) % (fresh.length || options.length)];
    const gate = composeScene(world, request, { viewportWidth: width, reducedMotion: reduce, visual });
    if (!gate.ok) return null;
    if (visual) recentVisuals.current = [...recentVisuals.current, visual].slice(-3);
    const presentation = pickPresentation({
      mode: 'guided', visual: gate.plan.visual, openedRecord: request.intent === 'evidence' && !!request.evidenceIds?.length,
      seed: `${titleSeed}:${revision.current}`, recent: recentPresentations.current, viewportWidth: width,
    });
    if (presentation !== 'default') recentPresentations.current = [...recentPresentations.current, presentation].slice(-6);
    if (lensRef.current !== 'jobs') setLens('jobs');
    if (discoverRef.current) setDiscover(null);
    // Title effect: picked ONCE when the scene opens, from the founder's approved effects only (none approved → plain).
    const titleKey = `${gate.plan.intent}:${gate.plan.subjectId}`;
    const titleEffect = pickTitleEffect({
      mode: 'guided', headline: gate.plan.headline, eligible: loadApprovedTitleEffects(), seed: titleKey, recent: recentTitles.current,
      reducedMotion: reduce, viewportWidth: window.innerWidth, webgl2: hasWebGL2(),
    });
    if (titleEffect !== 'none') recentTitles.current = [...recentTitles.current, titleEffect].slice(-3);
    // Combined experience: the recipe of components for this story; Tim starts at beat 0 (the picture).
    const recipe = width > 900 ? recipeFor(world, request, { viewportWidth: width, reducedMotion: reduce }) : [];
    const next = { plan: gate.plan, request, titleEffect, titleKey, presentation, recipe, beat: 0 };
    composedRef.current = next;
    setComposed(next);
    revision.current += 1;
    return ack('applied');
  }, [ack, world]);

  /** The bubble's photo thumbnail, measured relative to the stage: the shared-layout source rect. */
  const photoOrigin = useCallback((id: string): Rect | null => {
    const base = root.current?.getBoundingClientRect();
    const bubble = markers.current.get(id)?.bubble ?? root.current?.querySelector(`.mcb-flat[data-id="${id}"]`);
    const thumb = bubble?.querySelector('.mcb-photo')?.getBoundingClientRect();
    if (!base || !thumb || thumb.width === 0) return null;
    return { left: thumb.left - base.left, top: thumb.top - base.top, width: thumb.width, height: thumb.height };
  }, []);

  /**
   * Navigation tickets (fixes VB-067): every navigation takes a ticket; after any await it continues only if no newer
   * navigation started meanwhile. Without this, a slow restore (exit animation, camera flight — far slower when the
   * browser throttles timers) finished AFTER a newer command and overwrote its state.
   */
  const navTicket = useRef(0);
  /** A job counts as open only while it is entered — a job that is closing is no longer the owner's subject. */
  const enteredJob = () => (openRef.current?.phase === 'enter' ? openRef.current : null);

  const waitFor = (slot: React.MutableRefObject<(() => void) | null>, ms: number) =>
    new Promise<boolean>((resolve) => {
      const timer = window.setTimeout(() => { slot.current = null; resolve(false); }, ms);
      slot.current = () => { window.clearTimeout(timer); slot.current = null; resolve(true); };
    });

  /** `via`: 'manual' when the owner opens the job, 'guided' when Tim does (Guided Intelligence). */
  const focus = useCallback(async (id: string, startContext: ProjectContext = 'overview', via: ExploreMode = 'manual'): Promise<CanvasAck> => {
    const p = byId.get(id);
    if (!p) return ack('rejected', 'UNKNOWN_TARGET');
    const ticket = ++navTicket.current;
    if (via === 'manual') emitOwnerAction(`The owner opened ${p.name} on the screen.`);
    closeComposed();
    if (lensRef.current !== 'jobs') setLens('jobs');
    if (discoverRef.current) setDiscover(null);
    if (openRef.current?.id === id && openRef.current.phase === 'enter') {
      contextRef.current = startContext; // context reads match the ack, not the next render
      setContext(startContext);
      return ack('applied');
    }
    contextRef.current = startContext;
    setContext(startContext);
    if (openRef.current) { openRef.current = null; setOpen(null); } // switching jobs: drop the old view instantly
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
      if (flown === 'cancelled' || selectedRef.current !== id || navTicket.current !== ticket) return ack('cancelled');
    }
    // Chosen ONCE as the job opens and kept while the owner reads (no composition change mid-reading).
    const atmosphere = atmosphereFor('living-project', via, { seed: `${id}:${revision.current}`, recent: recentAtmospheres.current });
    if (via === 'guided') recentAtmospheres.current = [...recentAtmospheres.current, atmosphere].slice(-3);
    // Enter project (wave 2): GUIDED ONLY (founder 2026-12-02: manual keeps today's exact look and motion). The job
    // view it lands on never changes.
    const entrance = via !== 'guided' ? 'flip' as const : pickEntrance({
      seed: `${id}:${revision.current}`, recent: recentEntrances.current,
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches, hasPhoto: !!photosRef.current[p.heroAssetId],
    });
    if (via === 'guided') recentEntrances.current = [...recentEntrances.current, entrance].slice(-3);
    const entering = { id, origin: photoOrigin(id), phase: 'enter' as const, atmosphere, entrance };
    openRef.current = entering; // same-tick commands see the job as open
    setOpen(entering);
    const entered = await waitFor(enterWaiter, 1_600);
    if (selectedRef.current !== id || navTicket.current !== ticket) return ack('cancelled');
    return ack(entered && flown === 'applied' ? 'applied' : 'accepted');
  }, [ack, byId, closeComposed, fly, photoOrigin]);

  /** Remote tab clicked while a scene is open: close the scene and open that tab of its job — a manual action. */
  const openSceneTab = useCallback((projectId: string, next: ProjectContext) => {
    closeComposed();
    if (enteredJob()?.id === projectId) {
      navTicket.current += 1;
      contextRef.current = next;
      setContext(next);
      return;
    }
    void focus(projectId, next, 'manual');
  }, [closeComposed, focus]);
  const openSceneTabNoted = useCallback((projectId: string, next: ProjectContext) => {
    openSceneTab(projectId, next);
    emitOwnerAction(`The owner switched to the ${TAB_NAME[next]} tab for ${byId.get(projectId)?.name ?? 'the job'}.`);
  }, [byId, openSceneTab]);

  /** `owner`: the ticket of a navigation that restores as its first step (switchLens) — newer commands cancel both. */
  const restore = useCallback(async (owner?: number): Promise<CanvasAck> => {
    const ticket = owner ?? ++navTicket.current;
    closeComposed();
    if (discoverRef.current) setDiscover(null);
    const current = openRef.current;
    if (current) {
      const exiting = { ...current, origin: photoOrigin(current.id), phase: 'exit' as const };
      // The ref changes NOW (not on the next render): a command arriving in the same tick must already see a closing
      // job, not an open one (VB-067 — a lens change landed on the closing job's Crew tab).
      openRef.current = exiting;
      setOpen(exiting); // collapse back into the bubble
      await waitFor(exitWaiter, 900);
      if (navTicket.current !== ticket) return ack('cancelled'); // a newer command owns the canvas now
      openRef.current = null;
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
    closeComposed();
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
    closeComposed();
    if (enteredJob()) {
      navTicket.current += 1;
      const view = LENS_CONTEXT[next];
      contextRef.current = view;
      setContext(view);
      revision.current += 1;
      return ack('applied');
    }
    // A job that is still closing is finished first, then the lens changes (never the closing job's tab — VB-067).
    // The ticket is taken BEFORE that restore: a command issued later (e.g. focus) cancels the whole lens change.
    const ticket = ++navTicket.current;
    if (selectedRef.current || openRef.current) {
      await restore(ticket);
      if (navTicket.current !== ticket) return ack('cancelled');
    }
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
    if (navTicket.current !== ticket) return ack('applied'); // lens already set; a newer command owns the motion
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
    closeComposed();
    const target = projectId ?? enteredJob()?.id ?? selectedRef.current;
    if (!target) return ack('rejected', 'NO_PROJECT_OPEN');
    if (enteredJob()?.id !== target) return focus(target, next, 'guided');
    navTicket.current += 1;
    contextRef.current = next;
    setContext(next);
    revision.current += 1;
    return ack('applied');
  }, [ack, focus]);

  // ── Canvas bridge: the same operations, driven by voice ────────────────
  useEffect(() => {
    if (mode === 'loading') return;
    const state = (): GuidedState => ({
      openId: enteredJob()?.id ?? null,
      selectedId: selectedRef.current,
      composedProjectId: composedRef.current?.request.projectId ?? null,
      composed: !!composedRef.current,
    });
    /** Execute a guided route (decided by the pure router the visual benchmark also scores). */
    const run = async (route: GuidedRoute): Promise<CanvasAck> => {
      switch (route.kind) {
        case 'compose': return showComposed(route.request) ?? run(route.fallback); // gate refused → the approved view
        case 'open': return focus(route.projectId, 'overview', 'guided');
        case 'context': return showContext(route.projectId, route.context);
        case 'suppliers': return enterDiscover(route.projectId, route.highlight);
        case 'lens': return switchLens(route.lens);
        case 'highlight': return highlight(route.targetId);
        case 'close_scene': closeComposed(); return ack('applied'); // one step back: the exact prior view
        case 'next_beat': {
          // Tim's gesture: the open recipe moves to its next beat (component) on the same stage.
          const cur = composedRef.current;
          if (!cur) return ack('rejected', 'NO_SCENE_OPEN');
          const next = { ...cur, beat: cur.beat + 1 };
          composedRef.current = next;
          setComposed(next);
          revision.current += 1;
          return ack('applied');
        }
        case 'restore': return restore();
        case 'reject': return ack('rejected', route.code);
      }
    };
    const dispatch = (command: CanvasCommand): Promise<CanvasAck> => run(routeGuidedCommand(world, command, state()));
    return registerCanvasBridge({
      compose: (signal) => run(routeSceneSignal(world, signal)),
      // Proactive Tim: the agenda item he opens with — a gated composed scene, or the job itself.
      lead: (scene) => (scene.intent === 'open' || !byId.has(scene.projectId)
        ? run(byId.has(scene.projectId) ? { kind: 'open', projectId: scene.projectId } : { kind: 'reject', code: 'UNKNOWN_TARGET' })
        : run({ kind: 'compose', request: { intent: scene.intent, projectId: scene.projectId } as SceneRequest, fallback: { kind: 'open', projectId: scene.projectId } })),
      context: async () => ({
        status: 'ok',
        view: composedRef.current ? 'composed_scene' : discoverRef.current ? 'supplier_options' : openRef.current ? 'project' : modeRef.current === 'map' ? '3d_map' : 'offline_schematic',
        scene: composedRef.current ? { intent: composedRef.current.plan.intent, subjectId: composedRef.current.plan.subjectId, headline: composedRef.current.plan.headline.join(' ') } : null,
        subjectId: selectedRef.current,
        lens: lensRef.current,
        projectDetail: openRef.current ? contextRef.current : null,
        revision: revision.current,
        visibleProjectIds: visible.map((p) => p.id),
      }),
      dispatch,
    });
  }, [ack, byId, closeComposed, enterDiscover, focus, highlight, mode, restore, showComposed, showContext, switchLens, visible, world]);

  const selected = selectedId ? byId.get(selectedId) ?? null : null;
  const mappedCount = visible.filter(isMapped).length;
  const openProject = open ? byId.get(open.id) ?? null : null;
  const insight = openProject
    ? projectInsight(openProject, { schedule: world.schedule, crews: world.crews, orders: world.orders, timezone: world.timezone, budgets: world.budgets })
    : null;
  const comparison = discover ? compareSupplierOptions(world, discover.projectId) : null;
  const discoverProject = discover ? byId.get(discover.projectId) ?? null : null;

  return (
    <div ref={root} className="mcm" data-mode={mode} data-steady={steady} data-open={!!open} data-lens={lens} data-discover={!!discover}>
      {operationsReview
        ? <OperationsOverview world={world} projects={visible} lens={lens} onOpen={id => { void focus(id); }} />
        : <div ref={host} className="mcm-host" aria-hidden={mode !== 'map'} />}

      {!operationsReview && mode === 'schematic' && (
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
          atmosphere={open.atmosphere}
          entrance={open.entrance}
          strip={visible.filter((v) => v.id !== open.id).map((v) => photos[v.heroAssetId]).filter((u): u is string => !!u)}
        />
      )}

      {/* Guided only: during a Tim session the map's real loading phases show; manual keeps today's quiet fade. */}
      {voice && voice.state !== 'idle' && mode !== 'schematic' && !(mode === 'map' && steady) && (
        <div className="mcm-loader">
          <ProgressiveFluxLoader phases={MAP_PHASES} current={mode === 'loading' ? 0 : 1} label="Getting your jobs ready" />
        </div>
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

      <AnimatePresence>
        {composed && (
          <motion.div key="composed" className="mcm-composed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.28 }}>
            {/* One opaque stage under every scene: a scene swap cross-fades content only, never the map behind it. */}
            <AnimatePresence initial={false}>
              <motion.div
                key={`${composed.plan.intent}:${composed.plan.subjectId}:${composed.plan.headline.join(' ')}`}
                className="mcm-composed-scene"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.24 }}
              >
                <SceneComposer plan={composed.plan} photos={photos} onBack={backFromScene} titleEffect={composed.titleEffect} titleKey={composed.titleKey} presentation={composed.presentation}
                  recipe={composed.recipe.length ? composed.recipe : undefined} beat={composed.recipe.length ? composed.beat : undefined} />
              </motion.div>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {composed
        ? <FloatingRemote mode="project" value={SCENE_TAB[composed.request.intent]} onChange={(next) => { openSceneTabNoted(composed.request.projectId, next); }} voice={voice} />
        : discover
        ? <FloatingRemote mode="project" value="materials" onChange={(next) => { void exitDiscover(next); }} voice={voice} />
        : open && open.phase === 'enter'
        ? <FloatingRemote mode="project" value={context} onChange={(next) => { closeComposed(); setContext(next); emitOwnerAction(`The owner switched to the ${TAB_NAME[next]} tab for ${byId.get(open.id)?.name ?? 'the job'}.`); }} voice={voice} />
        : !selected && <FloatingRemote mode="portal" value={lens} onChange={(next) => { void switchLens(next); emitOwnerAction(`The owner switched to the ${LENS_NAME[next]} view.`); }} voice={voice} />}

      {selected && !composed && (
        <div className="mcm-back">
          <GlassButton size="small" appearance="dark" tint="rgba(204,85,0,0.18)"
            onClick={() => { void (discover ? exitDiscover() : restore()); emitOwnerAction('The owner went back to all jobs.'); }}
            aria-label={discover && discoverProject ? `Back to ${discoverProject.name}` : 'Back to all jobs'}>
            {/* Text only, same glass button (founder, 2026-12-01: "All jobs without the arrow"). */}
            {discover && discoverProject ? discoverProject.name : 'All jobs'}
          </GlassButton>
        </div>
      )}

      {/* Keyboard and screen-reader list of every visible job (the map is pointer-first). */}
      {!operationsReview && <nav className="mcm-list" aria-label="Jobs on the map">
        <ul>
          {visible.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => { void focus(p.id); }} aria-pressed={selectedId === p.id}>
                {p.name}: {projectStatus(p).label}{!isMapped(p) ? ' (no map location)' : ''}
              </button>
            </li>
          ))}
        </ul>
      </nav>}
      <p className="mcs-sr" aria-live="polite">
        {discover && comparison && discoverProject
          ? `Supplier options for ${discoverProject.name}: ${comparison.options.length} ways to get the ${comparison.material.toLowerCase()}. Press Escape to go back.`
          : selected ? `Showing ${selected.name}. ${projectStatus(selected).label}.${insight ? ` ${insight.text}` : ''} Press Escape for all jobs.`
          : mode === 'map' ? `${mappedCount} jobs on the map.` : ''}
      </p>
    </div>
  );
}
