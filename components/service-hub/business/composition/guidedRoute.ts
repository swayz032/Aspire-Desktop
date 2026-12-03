/**
 * Guided routing (Visual Direction Kit V1.0) — the ONE place that decides what a guided canvas command shows.
 *
 * Pure: given the world, Tim's validated CanvasScript command and what is open right now, it returns a route.
 * The canvas executes the route; the visual benchmark scores Tim's tool calls with the very same function, so the
 * benchmark measures what the owner would actually see. Manual clicks never come through here.
 *
 *   budget                      → composed Money scene      (cost_composition)
 *   compare quotes              → composed Compare scene    (compare_outcomes)   · map discovery if refused
 *   schedule on the delayed job → composed Schedule scene   (time_dependency)    · other jobs keep the Schedule tab
 *   evidence                    → composed Evidence scene   (evidence)           · Files tab if refused
 *   crew-move engine result     → composed Crew move scene  (workforce_move)
 *
 * A composed route always carries the approved view to fall back to when the quality gate refuses the scene.
 */
import type { CanvasCommand, SceneSignal } from '@/lib/magicCanvas/canvasBridge';
import type { BusinessWorld } from '../businessWorld';
import type { Lens } from '../FloatingRemote.web';
import type { ProjectContext } from '../ProjectContexts.web';
import type { SceneRequest } from './director';
import { compareSupplierOptions } from '../supplierOptions';

/** What is on the canvas when the command arrives. */
export type GuidedState = { openId: string | null; selectedId: string | null; composedProjectId: string | null; composed: boolean };
export const EMPTY_STATE: GuidedState = { openId: null, selectedId: null, composedProjectId: null, composed: false };

export type GuidedRoute =
  | { kind: 'compose'; request: SceneRequest; fallback: GuidedRoute }
  | { kind: 'open'; projectId: string }
  | { kind: 'context'; projectId: string | null; context: ProjectContext }
  | { kind: 'suppliers'; projectId: string; highlight: string[] }
  | { kind: 'lens'; lens: Lens }
  | { kind: 'highlight'; targetId: string }
  | { kind: 'close_scene' }
  | { kind: 'next_beat' }
  | { kind: 'restore' }
  | { kind: 'reject'; code: string };

/** CanvasScript reveal layers → project detail contexts (routes/weather have no data yet). */
export const LAYER_CONTEXT: Partial<Record<string, ProjectContext>> = {
  progress: 'overview', people: 'crew', equipment: 'crew', schedule: 'schedule',
  materials: 'materials', budget: 'money', evidence: 'files',
};

/** A lens change while a job is open shows THAT job's view of the lens (one entity across views, V1.2 MC-44). */
export const LENS_CONTEXT: Record<Lens, ProjectContext> = { jobs: 'overview', schedule: 'schedule', workforce: 'crew' };

const isProject = (world: BusinessWorld, id: string) => world.projects.some((p) => p.id === id);

/** The supplier map needs real alternatives (a delayed order with priced quotes) — same rule as the canvas. */
const suppliersRoute = (world: BusinessWorld, projectId: string, highlight: string[] = []): GuidedRoute =>
  compareSupplierOptions(world, projectId) ? { kind: 'suppliers', projectId, highlight } : { kind: 'reject', code: 'NO_SUPPLIER_OPTIONS' };

/** Guided layer → composed scene request, or null to keep today's approved view for that layer. */
export function sceneForLayer(world: BusinessWorld, layer: string, projectId: string): SceneRequest | null {
  if (!isProject(world, projectId)) return null;
  if (layer === 'budget') return { intent: 'cost_composition', projectId };
  if (layer === 'schedule' && world.delayScenario?.projectId === projectId) return { intent: 'time_dependency', projectId };
  if (layer === 'evidence') return { intent: 'evidence', projectId };
  // Living Project History: progress on a job that has a labelled future/alternate image (other jobs keep Overview).
  if (layer === 'progress' && (world.alternateAssets ?? []).some((a) => a.projectId === projectId)) return { intent: 'project_history', projectId };
  return null;
}

const layerView = (layer: string, projectId: string | null): GuidedRoute => {
  const at = LAYER_CONTEXT[layer];
  return at ? { kind: 'context', projectId, context: at } : { kind: 'reject', code: 'LAYER_NOT_AVAILABLE_YET' };
};

const withScene = (request: SceneRequest | null, fallback: GuidedRoute): GuidedRoute =>
  request ? { kind: 'compose', request, fallback } : fallback;

export function routeGuidedCommand(world: BusinessWorld, command: CanvasCommand, state: GuidedState): GuidedRoute {
  switch (command.action) {
    case 'focus':
    case 'camera_focus': {
      if (!isProject(world, command.targetId)) return { kind: 'reject', code: 'UNKNOWN_TARGET' };
      if (!command.layer) return { kind: 'open', projectId: command.targetId };
      if (command.layer === 'suppliers') return suppliersRoute(world, command.targetId);
      return withScene(sceneForLayer(world, command.layer, command.targetId), layerView(command.layer, command.targetId));
    }
    case 'highlight': return { kind: 'highlight', targetId: command.targetId };
    case 'cancel': return state.composed ? { kind: 'close_scene' } : { kind: 'restore' }; // one step back: the exact prior view
    case 'restore_view': return { kind: 'restore' };
    case 'next_beat': return state.composed ? { kind: 'next_beat' } : { kind: 'reject', code: 'NO_SCENE_OPEN' };
    case 'set_lens': return { kind: 'lens', lens: command.lens };
    case 'reveal': {
      if (command.targetId && !isProject(world, command.targetId)) return { kind: 'reject', code: 'UNKNOWN_TARGET' };
      if (command.layer === 'suppliers') {
        const target = command.targetId ?? state.openId ?? state.selectedId
          ?? world.orders.find((o) => o.status === 'delayed')?.projectId ?? null;
        return target ? suppliersRoute(world, target) : { kind: 'reject', code: 'NO_PROJECT_OPEN' };
      }
      const subject = command.targetId ?? state.openId ?? state.selectedId ?? state.composedProjectId ?? null;
      return withScene(subject ? sceneForLayer(world, command.layer, subject) : null, layerView(command.layer, command.targetId ?? null));
    }
    case 'compare': {
      const quotes = world.quotes.filter((q) => command.targetIds.includes(q.id));
      if (quotes.length === 0 || quotes.length !== command.targetIds.length) return { kind: 'reject', code: 'COMPARE_SUPPORTS_QUOTES_ONLY' };
      // Compare → Decision preview (both outcomes side by side); "reveal suppliers" keeps the map discovery.
      const projectId = quotes[0].projectId;
      return { kind: 'compose', request: { intent: 'compare_outcomes', projectId }, fallback: suppliersRoute(world, projectId, quotes.map((q) => q.id)) };
    }
    case 'present_evidence': {
      // "Show me the Pine Belt quote" may arrive as the quote/order ID (Q-02) rather than its record (E-09): resolve a
      // quote or order to the record about it. Anything that resolves to no record still fails closed.
      const recordIds = command.evidenceIds
        .map((id) => world.evidence.find((e) => e.id === id)?.id ?? world.evidence.find((e) => e.subjectId === id && !isProject(world, id))?.id)
        .filter((id): id is string => !!id);
      const ev = world.evidence.find((e) => recordIds.includes(e.id));
      if (!ev) return { kind: 'reject', code: 'UNKNOWN_EVIDENCE' };
      const owner = isProject(world, ev.subjectId) ? ev.subjectId
        : world.orders.find((o) => o.id === ev.subjectId)?.projectId ?? world.quotes.find((q) => q.id === ev.subjectId)?.projectId ?? null;
      if (!owner) return { kind: 'reject', code: 'UNKNOWN_EVIDENCE' };
      return { kind: 'compose', request: { intent: 'evidence', projectId: owner, evidenceIds: recordIds }, fallback: { kind: 'context', projectId: owner, context: 'files' } };
    }
    default: return { kind: 'reject', code: 'NOT_SUPPORTED_YET' };
  }
}

/** Engine results that compose a scene (internal signal, not a Tim command). */
export function routeSceneSignal(world: BusinessWorld, signal: SceneSignal): GuidedRoute {
  if (signal.kind !== 'workforce_move' || !isProject(world, signal.toProjectId) || !isProject(world, signal.fromProjectId)) return { kind: 'reject', code: 'UNKNOWN_TARGET' };
  return {
    kind: 'compose',
    request: { intent: 'workforce_move', projectId: signal.toProjectId, fromProjectId: signal.fromProjectId, workers: signal.workers },
    fallback: { kind: 'reject', code: 'SCENE_NOT_AVAILABLE' },
  };
}

/** What the owner ends up looking at, as a benchmark label (intent + job). */
export type VisualLabel = { intent: string; job: string | null };
const CONTEXT_LABEL: Record<ProjectContext, string> = {
  overview: 'profile', crew: 'crew_view', schedule: 'schedule_view', materials: 'materials_view', money: 'money_tab', files: 'files_view',
};

export function visualLabel(route: GuidedRoute, state: GuidedState): VisualLabel {
  switch (route.kind) {
    case 'compose': return { intent: route.request.intent, job: route.request.projectId };
    case 'open': return { intent: 'profile', job: route.projectId };
    case 'context': return { intent: CONTEXT_LABEL[route.context], job: route.projectId ?? state.openId ?? state.selectedId };
    case 'suppliers': return { intent: 'map_suppliers', job: route.projectId };
    case 'lens': return state.openId ? { intent: CONTEXT_LABEL[LENS_CONTEXT[route.lens]], job: state.openId } : { intent: `lens:${route.lens}`, job: null };
    case 'highlight': return { intent: 'highlight', job: route.targetId };
    case 'close_scene': return { intent: 'close_scene', job: null };
    case 'next_beat': return { intent: 'next_beat', job: state.composedProjectId };
    case 'restore': return { intent: 'overview', job: null };
    case 'reject': return { intent: `rejected:${route.code}`, job: null };
  }
}

/** Canvas state after a route is applied (gate assumed to pass; the benchmark checks the gate separately). */
export function nextState(route: GuidedRoute, state: GuidedState): GuidedState {
  switch (route.kind) {
    case 'compose': return { ...state, composed: true, composedProjectId: route.request.projectId };
    case 'open': return { openId: route.projectId, selectedId: route.projectId, composed: false, composedProjectId: null };
    case 'context': { const id = route.projectId ?? state.openId ?? state.selectedId; return { openId: id, selectedId: id, composed: false, composedProjectId: null }; }
    case 'suppliers': return { openId: route.projectId, selectedId: route.projectId, composed: false, composedProjectId: null };
    case 'lens': return state.openId ? { ...state, composed: false, composedProjectId: null } : { ...EMPTY_STATE };
    case 'close_scene': return { ...state, composed: false, composedProjectId: null };
    case 'restore': return { ...EMPTY_STATE };
    default: return state;
  }
}
