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
  | { action: 'focus' | 'camera_focus' | 'isolate' | 'highlight'; targetId: string }
  | { action: 'reveal'; layer: CanvasLayer }
  | { action: 'set_lens'; lens: CanvasLens }
  | { action: 'compare'; targetIds: string[] }
  | { action: 'present_evidence'; evidenceIds: string[] }
  | { action: 'restore_view' | 'cancel' };

export type CanvasAckStatus = 'accepted' | 'applied' | 'cancelled' | 'stale' | 'rejected' | 'failed';
export type CanvasAck = { status: CanvasAckStatus; revision?: number; selectedIds?: string[]; code?: string };
export type CanvasFailure = { status: 'error'; code: 'CANVAS_UNAVAILABLE' | 'INVALID_COMMAND' };

export interface CanvasBridge {
  context(): Promise<unknown>;
  dispatch(command: CanvasCommand): Promise<CanvasAck>;
}

const LAYERS: readonly CanvasLayer[] = ['progress', 'people', 'materials', 'equipment', 'budget', 'schedule', 'suppliers', 'routes', 'weather', 'evidence'];
const LENSES: readonly CanvasLens[] = ['jobs', 'schedule', 'workforce'];
const TARGETED = ['focus', 'camera_focus', 'isolate', 'highlight'] as const;

let active: CanvasBridge | null = null;

/** Called by the canvas engine on mount; returns the unregister function for unmount. */
export function registerCanvasBridge(bridge: CanvasBridge): () => void {
  active = bridge;
  return () => { if (active === bridge) active = null; };
}

export function getCanvasBridge(): CanvasBridge | null {
  return active;
}

const asId = (value: unknown): string | null =>
  typeof value === 'string' && /^[A-Z]{1,3}-\d{2}$/.test(value.trim()) ? value.trim() : null;

/** Map an agent's flat tool parameters onto one CanvasScript command, or null when invalid. */
export function toCanvasCommand(params: Record<string, unknown>): CanvasCommand | null {
  const action = params.action;
  if ((TARGETED as readonly unknown[]).includes(action)) {
    const targetId = asId(params.target_id);
    return targetId ? { action: action as (typeof TARGETED)[number], targetId } : null;
  }
  if (action === 'reveal') return LAYERS.includes(params.layer as CanvasLayer) ? { action, layer: params.layer as CanvasLayer } : null;
  if (action === 'set_lens') return LENSES.includes(params.lens as CanvasLens) ? { action, lens: params.lens as CanvasLens } : null;
  if (action === 'compare' || action === 'present_evidence') {
    const raw = typeof params.target_ids === 'string' ? params.target_ids.split(',') : [];
    const ids = raw.map(asId);
    if (ids.some((id) => id === null) || new Set(ids).size !== ids.length) return null;
    const clean = ids as string[];
    if (clean.length < (action === 'compare' ? 2 : 1) || clean.length > 20) return null;
    return action === 'compare' ? { action, targetIds: clean } : { action, evidenceIds: clean };
  }
  if (action === 'restore_view' || action === 'cancel') return { action };
  return null;
}

export async function readCanvasContext(): Promise<unknown | CanvasFailure> {
  const bridge = active;
  if (!bridge) return { status: 'error', code: 'CANVAS_UNAVAILABLE' };
  try { return await bridge.context(); } catch { return { status: 'error', code: 'CANVAS_UNAVAILABLE' }; }
}

export async function dispatchCanvasCommand(params: Record<string, unknown>): Promise<CanvasAck | CanvasFailure> {
  const bridge = active;
  if (!bridge) return { status: 'error', code: 'CANVAS_UNAVAILABLE' };
  const command = toCanvasCommand(params);
  if (!command) return { status: 'error', code: 'INVALID_COMMAND' };
  try { return await bridge.dispatch(command); } catch { return { status: 'error', code: 'CANVAS_UNAVAILABLE' }; }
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
  };
}
