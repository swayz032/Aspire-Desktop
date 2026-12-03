/**
 * In-browser stage of the visual benchmark: replays each question's reference script through the REAL canvas
 * (dev hook, EXPO_PUBLIC_TEST_TIM builds only) and audits the rendered composed scene with `auditLayout` at the
 * native stage and at a 1050×520 laptop stage. No model, no API cost. Bundled by esbuild and loaded into the
 * page by the benchmark operator; results land on `window.__vbReplay`.
 *
 *   npx esbuild dev/visual-benchmark/browser-replay.ts --bundle --format=iife --outfile=dist/__bench/replay.js
 */
import { auditLayout, type LayoutDefect } from '@/components/service-hub/business/composition/auditLayout';
import scripts from './results/browser-scripts.json';

type Dev = {
  context: () => Promise<{ view: string; lens?: string; scene: { intent: string; subjectId: string } | null; subjectId: string | null; projectDetail: string | null }>;
  control: (p: Record<string, unknown>) => Promise<{ status: string; code?: string }>;
  compose: (s: Record<string, unknown>) => Promise<{ status: string; code?: string }>;
};
type Entry = (typeof scripts)[number];
type Row = { id: string; label: string; expected: string[]; match: boolean; acks: string[]; native: LayoutDefect[]; laptop: LayoutDefect[]; skipped?: string };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const CONTEXT_LABEL: Record<string, string> = { overview: 'profile', crew: 'crew_view', schedule: 'schedule_view', materials: 'materials_view', money: 'money_tab', files: 'files_view' };
const COMPOSE_CMD: Record<string, Record<string, unknown>> = {
  cost_composition: { action: 'focus', layer: 'budget' }, compare_outcomes: { action: 'compare', target_ids: 'Q-01,Q-02' },
  time_dependency: { action: 'reveal', layer: 'schedule' }, evidence: { action: 'present_evidence', target_ids: 'E-08' },
};

async function labelOf(dev: Dev): Promise<string> {
  const c = await dev.context();
  if (c.view === 'composed_scene' && c.scene) return `${c.scene.intent}:${c.scene.subjectId}`;
  if (c.view === 'project') return `${CONTEXT_LABEL[c.projectDetail ?? 'overview']}:${c.subjectId}`;
  if (c.view === 'supplier_options') return `map_suppliers:${c.subjectId ?? 'P-03'}`;
  return c.lens && c.lens !== 'jobs' ? `lens:${c.lens}:null` : 'overview:null';
}

function audit(): LayoutDefect[] {
  const scene = document.querySelector<HTMLElement>('.mcm-composed .scn');
  return scene ? auditLayout(scene, { remote: document.querySelector('.mcr-track') }) : [];
}

async function auditLaptop(): Promise<LayoutDefect[]> {
  const host = document.querySelector<HTMLElement>('.mcm-composed');
  if (!host) return [];
  Object.assign(host.style, { inset: 'auto', top: '0', left: '0', width: '1050px', height: '520px' });
  await wait(300);
  const d = audit().filter((x) => x.code !== 'REMOTE_OVERLAP'); // the remote does not move with the simulated stage
  host.removeAttribute('style');
  return d;
}

async function replay(dev: Dev, e: Entry): Promise<Row> {
  const expected = e.expect.map(([i, j]) => `${i}:${j ?? '*'}`);
  if (e.fixture !== 'base') return { id: e.id, label: '', expected, match: false, acks: [], native: [], laptop: [], skipped: `fixture ${e.fixture} is jest-only (the live canvas reads the shipped world)` };
  await dev.control({ action: 'restore_view' }); await wait(1600);
  const ctx = e.context;
  if (typeof ctx === 'string') { await dev.control({ action: 'focus', target_id: ctx }); await wait(1800); }
  else if (ctx && 'lens' in ctx && ctx.lens) { await dev.control({ action: 'set_lens', lens: ctx.lens }); await wait(1200); }
  else if (ctx && 'open' in ctx && ctx.open) {
    await dev.control({ action: 'focus', target_id: ctx.open }); await wait(1800);
    if ('composed' in ctx && ctx.composed) { await dev.control({ ...COMPOSE_CMD[ctx.composed], ...(ctx.composed === 'cost_composition' ? { target_id: ctx.open } : {}) }); await wait(1400); }
  }
  const acks: string[] = [];
  for (const call of e.script) {
    if (call.tool === 'canvas_control') { const a = await dev.control(call.params); acks.push(`${a.status}${a.code ? `:${a.code}` : ''}`); }
    else if (call.tool === 'preview_crew_move') {
      const p = call.params as { from_project_id: string; to_project_id: string; workers: number };
      const a = await dev.compose({ kind: 'workforce_move', toProjectId: p.to_project_id, fromProjectId: p.from_project_id, workers: p.workers });
      acks.push(`${a.status}${a.code ? `:${a.code}` : ''}`);
    }
    await wait(900);
  }
  await wait(1500);
  const label = await labelOf(dev);
  // close_scene is right only if the owner lands on the exact view that was open before the scene.
  const prior = ctx && typeof ctx === 'object' && 'open' in ctx && ctx.open ? `profile:${ctx.open}` : null;
  // A date what-if is an engine preview (no screen change): the visible part is that job's schedule.
  const screenOf = (i: string, j: string | null) => (i === 'schedule_change' ? [`schedule_view:${j}`, `time_dependency:${j}`] : [`${i}:${j ?? 'null'}`]);
  const pairs = e.expect as Array<[string, string | null]>;
  const match = pairs.some(([i, j]) => screenOf(i, j).includes(label) || (j === null && label.startsWith(`${i}:`)))
    || (pairs.some(([i]) => i === 'no_visual') && e.script.length === 0)
    || (pairs.some(([i]) => i === 'close_scene') && prior !== null && label === prior);
  const composed = !!document.querySelector('.mcm-composed .scn');
  return { id: e.id, label, expected, match, acks, native: composed ? audit() : [], laptop: composed ? await auditLaptop() : [] };
}

declare global { interface Window { __magicCanvasDev?: Dev; __vbReplay?: { done: boolean; rows: Row[]; error?: string } } }

window.__vbReplay = { done: false, rows: [] };
void (async () => {
  try {
    const dev = window.__magicCanvasDev;
    if (!dev) throw new Error('dev hook missing (EXPO_PUBLIC_TEST_TIM build required)');
    for (const e of scripts) window.__vbReplay!.rows.push(await replay(dev, e));
    await dev.control({ action: 'restore_view' });
  } catch (err) { window.__vbReplay!.error = String(err); }
  window.__vbReplay!.done = true;
})();
