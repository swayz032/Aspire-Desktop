/**
 * Magic Canvas ↔ voice bridge (CanvasScript v1, Magic Canvas V1.1).
 *
 * The canvas engine registers itself here when it mounts. Voice agents (Test Tim today, governed
 * Tim later) never touch the DOM: they hand a semantic command to the registered engine, which
 * validates it against its own object registry and returns the ACTUAL acknowledgement.
 * With no engine registered every call fails closed with CANVAS_UNAVAILABLE — never a fake ack.
 */

export type CanvasLayer =
  | 'progress' | 'people' | 'materials' | 'equipment' | 'budget'
  | 'schedule' | 'suppliers' | 'routes' | 'weather' | 'evidence';
export type CanvasLens = 'jobs' | 'schedule' | 'workforce';

export type CanvasCommand =
  | { action: 'focus' | 'camera_focus' | 'isolate' | 'highlight'; targetId: string; layer?: CanvasLayer }
  | { action: 'reveal'; layer: CanvasLayer; targetId?: string }
  | { action: 'set_lens'; lens: CanvasLens }
  | { action: 'compare'; targetIds: string[] }
  | { action: 'present_evidence'; evidenceIds: string[] }
  | { action: 'restore_view' | 'cancel' }
  /** Tim's next beat on the open guided scene (founder 2026-12-02: Tim controls all motion). */
  | { action: 'next_beat' };

export type CanvasAckStatus = 'accepted' | 'applied' | 'cancelled' | 'stale' | 'rejected' | 'failed';
export type CanvasAck = { status: CanvasAckStatus; revision?: number; selectedIds?: string[]; code?: string };
export type CanvasFailure = { status: 'error'; code: 'CANVAS_UNAVAILABLE' | 'INVALID_COMMAND' };

export interface CanvasBridge {
  context(): Promise<unknown>;
  dispatch(command: CanvasCommand): Promise<CanvasAck>;
  /** Internal (NOT a Tim command): compose a scene from a completed engine tool result, e.g. a crew move. */
  compose?(scene: SceneSignal): Promise<CanvasAck>;
  /** Internal (NOT a Tim command): show the agenda item Tim opens his briefing with (proactive Tim). */
  lead?(scene: LeadScene): Promise<CanvasAck>;
}

/** What the canvas shows for Tim's opening agenda item: a composed scene, or simply the job ('open'). */
export type LeadScene = { intent: 'cost_composition' | 'compare_outcomes' | 'time_dependency' | 'evidence' | 'open'; projectId: string };

/** Internal scene signals the voice layer may raise after an engine tool succeeds (allowlisted, validated). */
export type SceneSignal = { kind: 'workforce_move'; toProjectId: string; fromProjectId: string; workers: number };

const LAYERS: readonly CanvasLayer[] = ['progress', 'people', 'materials', 'equipment', 'budget', 'schedule', 'suppliers', 'routes', 'weather', 'evidence'];
const LENSES: readonly CanvasLens[] = ['jobs', 'schedule', 'workforce'];
const TARGETED = ['focus', 'camera_focus', 'isolate', 'highlight'] as const;

let active: CanvasBridge | null = null;

/** Called by the canvas engine on mount; returns the unregister function for unmount. */
export function registerCanvasBridge(bridge: CanvasBridge): () => void {
  active = bridge;
  return () => { if (active === bridge) active = null; };
}

/**
 * A scene that takes Tim's commands ahead of the registered engine (the app's guided stage). It returns null to let the
 * command fall through to the engine (the manual map), so the manual experience is untouched while no guided scene is open.
 */
export interface CanvasInterceptor {
  context?(): unknown;
  lead(scene: LeadScene): CanvasAck | Promise<CanvasAck> | null;
  dispatch(command: CanvasCommand): CanvasAck | Promise<CanvasAck> | null;
}
let interceptor: CanvasInterceptor | null = null;
export function setCanvasInterceptor(next: CanvasInterceptor): () => void {
  interceptor = next;
  return () => { if (interceptor === next) interceptor = null; };
}

export function getCanvasBridge(): CanvasBridge | null {
  return active;
}

const asId = (value: unknown): string | null =>
  typeof value === 'string' && /^[A-Z]{1,3}-\d{2}$/.test(value.trim()) ? value.trim() : null;

/** Map an agent's flat tool parameters onto one CanvasScript command, or null when invalid. */
export function toCanvasCommand(params: Record<string, unknown>): CanvasCommand | null {
  const action = params.action;
  // An optional layer/target lets one command open a project AT a detail ("Premier Warehouse's budget").
  // Present-but-invalid values fail closed; absent ones are simply omitted.
  const hasLayer = params.layer !== undefined && params.layer !== null && params.layer !== '';
  const hasTarget = params.target_id !== undefined && params.target_id !== null && params.target_id !== '';
  if ((TARGETED as readonly unknown[]).includes(action)) {
    const targetId = asId(params.target_id);
    if (!targetId || (hasLayer && !LAYERS.includes(params.layer as CanvasLayer))) return null;
    const base = { action: action as (typeof TARGETED)[number], targetId };
    return hasLayer ? { ...base, layer: params.layer as CanvasLayer } : base;
  }
  if (action === 'reveal') {
    if (!LAYERS.includes(params.layer as CanvasLayer)) return null;
    const targetId = hasTarget ? asId(params.target_id) : null;
    if (hasTarget && !targetId) return null;
    return targetId ? { action, layer: params.layer as CanvasLayer, targetId } : { action, layer: params.layer as CanvasLayer };
  }
  if (action === 'set_lens') return LENSES.includes(params.lens as CanvasLens) ? { action, lens: params.lens as CanvasLens } : null;
  if (action === 'compare' || action === 'present_evidence') {
    const raw = typeof params.target_ids === 'string' ? params.target_ids.split(',') : [];
    const ids = raw.map(asId);
    if (ids.some((id) => id === null) || new Set(ids).size !== ids.length) return null;
    const clean = ids as string[];
    if (clean.length < (action === 'compare' ? 2 : 1) || clean.length > 20) return null;
    return action === 'compare' ? { action, targetIds: clean } : { action, evidenceIds: clean };
  }
  if (action === 'restore_view' || action === 'cancel' || action === 'next_beat') return { action };
  return null;
}

export async function readCanvasContext(): Promise<unknown | CanvasFailure> {
  try {
    const scene = interceptor?.context?.();
    if (scene != null) {
      const context = await scene;
      if (context != null) return context;
    }
    if (active) return await active.context();
  } catch { /* the canvas is unavailable */ }
  return { status: 'error', code: 'CANVAS_UNAVAILABLE' };
}

export async function dispatchCanvasCommand(params: Record<string, unknown>): Promise<CanvasAck | CanvasFailure> {
  const command = toCanvasCommand(params);
  if (!command) return { status: 'error', code: 'INVALID_COMMAND' };
  try {
    const taken = interceptor?.dispatch(command);
    if (taken) return await taken;
    if (active) return await active.dispatch(command);
  } catch { /* the canvas is unavailable */ }
  return { status: 'error', code: 'CANVAS_UNAVAILABLE' };
}

/**
 * Ask the canvas to compose a scene for a completed engine tool result. Validated here (allowlisted kind, demo IDs,
 * whole worker count); the canvas still runs the Director + quality gate. Tim cannot call this directly.
 */
export async function composeCanvasScene(signal: unknown): Promise<CanvasAck | CanvasFailure> {
  const bridge = active;
  if (!bridge?.compose) return { status: 'error', code: 'CANVAS_UNAVAILABLE' };
  const s = signal as Partial<SceneSignal> | null;
  const id = (v: unknown) => (typeof v === 'string' && /^P-\d{2}$/.test(v) ? v : null);
  if (!s || s.kind !== 'workforce_move' || !id(s.toProjectId) || !id(s.fromProjectId) || !Number.isInteger(s.workers) || (s.workers as number) < 1 || (s.workers as number) > 10) {
    return { status: 'error', code: 'INVALID_COMMAND' };
  }
  try { return await bridge.compose(s as SceneSignal); } catch { return { status: 'error', code: 'CANVAS_UNAVAILABLE' }; }
}

const LEAD_INTENTS: readonly LeadScene['intent'][] = ['cost_composition', 'compare_outcomes', 'time_dependency', 'evidence', 'open'];

/** Show the agenda item Tim opens with (validated; the canvas still runs the Director + quality gate). */
export async function leadCanvasScene(scene: unknown): Promise<CanvasAck | CanvasFailure> {
  const s = scene as Partial<LeadScene> | null;
  if (!s || !LEAD_INTENTS.includes(s.intent as LeadScene['intent']) || typeof s.projectId !== 'string' || !/^P-\d{2}$/.test(s.projectId)) {
    return { status: 'error', code: 'INVALID_COMMAND' };
  }
  try {
    const opened = interceptor?.lead(s as LeadScene);
    if (opened) return await opened;
    if (active?.lead) return await active.lead(s as LeadScene);
  } catch { /* the canvas is unavailable */ }
  return { status: 'error', code: 'CANVAS_UNAVAILABLE' };
}

/**
 * Owner actions on the canvas (manual clicks), as one short plain sentence, so Tim can follow the owner instead of
 * fighting for the screen. Debounced: a burst of clicks becomes one note (the latest).
 */
type OwnerListener = (note: string) => void;
const ownerListeners = new Set<OwnerListener>();
let ownerTimer: ReturnType<typeof setTimeout> | undefined;
export const OWNER_NOTE_DEBOUNCE_MS = 800;

export function onOwnerAction(listener: OwnerListener): () => void {
  ownerListeners.add(listener);
  return () => { ownerListeners.delete(listener); };
}

export function emitOwnerAction(note: string): void {
  if (ownerListeners.size === 0) return;
  clearTimeout(ownerTimer);
  ownerTimer = setTimeout(() => { for (const l of ownerListeners) l(note); }, OWNER_NOTE_DEBOUNCE_MS);
}

/**
 * Dev-only test hook (Test Tim builds only: EXPO_PUBLIC_TEST_TIM=true, never in production builds).
 * Exposes EXACTLY the functions Test Tim's get_canvas_context / canvas_control client tools call, so
 * scripted guidance and browser checks exercise the real voice path without a paid session.
 */
if (typeof window !== 'undefined' && process.env.EXPO_PUBLIC_TEST_TIM === 'true') {
  (window as unknown as { __magicCanvasDev?: unknown }).__magicCanvasDev = {
    context: readCanvasContext,
    control: dispatchCanvasCommand,
    compose: composeCanvasScene,
    lead: leadCanvasScene,
    onOwnerAction,
  };
}
