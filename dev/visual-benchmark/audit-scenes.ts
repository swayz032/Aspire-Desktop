/**
 * Layout audit of every distinct composed scene on the CURRENT build (VD-09 R3-1). Runs in the business page through the
 * dev hook; no camera flights and no timers (a hidden automation tab gets ~1 timer wake-up per minute), only
 * MessageChannel ticks. Each scene is audited with `auditLayout` at its native stage and three simulated stages.
 *
 *   npx esbuild dev/visual-benchmark/audit-scenes.ts --bundle --format=iife --outfile=dist/__bench/audit.js
 */
import { auditLayout, type LayoutDefect } from '@/components/service-hub/business/composition/auditLayout';

type Dev = {
  context: () => Promise<{ scene: { intent: string; subjectId: string; headline: string } | null }>;
  control: (p: Record<string, unknown>) => Promise<{ status: string; code?: string }>;
  compose: (s: Record<string, unknown>) => Promise<{ status: string; code?: string }>;
};
type Row = { scene: string; ack: string; intent: string | null; headline: string | null; stages: Record<string, { size: string; defects: LayoutDefect[] }> };

const tick = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
const settle = async () => { for (let i = 0; i < 12; i += 1) await tick(); };

const SCENES: Array<[string, (d: Dev) => Promise<{ status: string; code?: string }>]> = [
  ...['P-01', 'P-02', 'P-03', 'P-04', 'P-05', 'P-06'].map((p) => [`Money ${p}`, (d: Dev) => d.control({ action: 'focus', target_id: p, layer: 'budget' })] as [string, (d: Dev) => Promise<{ status: string }>]),
  ['Compare P-03', (d) => d.control({ action: 'compare', target_ids: 'Q-01,Q-02' })],
  ['Schedule P-03', (d) => d.control({ action: 'reveal', layer: 'schedule', target_id: 'P-03' })],
  ...['E-07', 'E-08', 'E-09', 'E-01'].map((e) => [`Evidence ${e}`, (d: Dev) => d.control({ action: 'present_evidence', target_ids: e })] as [string, (d: Dev) => Promise<{ status: string }>]),
  ['Crew move P-02→P-03 ×2', (d) => d.compose({ kind: 'workforce_move', toProjectId: 'P-03', fromProjectId: 'P-02', workers: 2 })],
  ['Crew move P-04→P-03 ×2 (blocked)', (d) => d.compose({ kind: 'workforce_move', toProjectId: 'P-03', fromProjectId: 'P-04', workers: 2 })],
  ['Crew move P-04→P-01 ×1', (d) => d.compose({ kind: 'workforce_move', toProjectId: 'P-01', fromProjectId: 'P-04', workers: 1 })],
  ['Crew move P-01→P-02 ×1', (d) => d.compose({ kind: 'workforce_move', toProjectId: 'P-02', fromProjectId: 'P-01', workers: 1 })],
];
const STAGES: Array<[string, number, number] | ['native', 0, 0]> = [['native', 0, 0], ['1366 window', 909, 640], ['laptop', 1050, 520], ['narrow laptop', 860, 520]];

// A local handle (not a global declaration) so this script and browser-replay.ts type-check in one program.
const page = window as unknown as { __magicCanvasDev?: Dev; __sceneAudit?: { done: boolean; rows: Row[]; error?: string; date: string } };
page.__sceneAudit = { done: false, rows: [], date: new Date().toISOString() };
const result = page.__sceneAudit;
void (async () => {
  try {
    const dev = page.__magicCanvasDev;
    if (!dev) throw new Error('dev hook missing');
    for (const [name, run] of SCENES) {
      const a = await run(dev);
      await settle();
      const c = await dev.context();
      // Exit animations need animation frames (paused in a hidden tab): audit the live layer for this scene only.
      const layer = [...document.querySelectorAll<HTMLElement>('.mcm-composed-scene')].filter((s) => s.querySelector(`.scn[data-intent="${c.scene?.intent}"]`)).at(-1);
      const host = document.querySelector<HTMLElement>('.mcm-composed');
      const row: Row = { scene: name, ack: `${a.status}${a.code ? `:${a.code}` : ''}`, intent: c.scene?.intent ?? null, headline: c.scene?.headline ?? null, stages: {} };
      for (const [label, w, h] of STAGES) {
        if (host && w) Object.assign(host.style, { inset: 'auto', top: '0', left: '0', width: `${w}px`, height: `${h}px` });
        await settle();
        const scn = layer?.querySelector<HTMLElement>('.scn');
        const r = scn?.getBoundingClientRect();
        row.stages[label] = { size: r ? `${Math.round(r.width)}x${Math.round(r.height)}` : 'none', defects: scn ? auditLayout(scn, { remote: w ? null : document.querySelector('.mcr-track') }) : [] };
      }
      host?.removeAttribute('style');
      result.rows.push(row);
    }
  } catch (e) { result.error = String(e); }
  result.done = true;
})();
