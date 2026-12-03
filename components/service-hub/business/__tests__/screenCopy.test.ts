/**
 * Keeps the wording at the founder's bar (2026-12-01: "no cut-off sentences", "talk to me", "no robot sentences",
 * "how do we keep the 9/10"). Every line on every screen — all six demo jobs plus the odd cases in
 * _fixtures/screenCopy.ts — is checked against the voice rules in ../copy, the tabs must agree on every shared amount,
 * and the full text must match the founder-approved list (__copy__/screen-copy.approved.txt). A wording change fails
 * here until the founder has read the new list (the received file is written next to the approved one).
 */
import * as fs from 'fs';
import * as path from 'path';
import type { CompositionPlan } from '@/lib/magicCanvas/composition';
import type { BusinessWorld } from '../businessWorld';
import { jobTabViews, TAB_LABEL, type JobTab } from '../composition/jobTabs';
import { composeScene, delayCost, type SceneRequest } from '../composition/director';
import { projectInsight } from '../projectInsight';
import { compareSupplierOptions } from '../supplierOptions';
import { copyProblems, overviewCopy, plainSupplier, usd } from '../copy';
import { EDGE_WORLDS, demoWorld, describePlan, screenLines } from './_fixtures/screenCopy';

const DESK = { viewportWidth: 1440, reducedMotion: false };
const TABS: JobTab[] = ['crew', 'schedule', 'materials', 'money', 'files'];
type Screen = { where: string; plan: CompositionPlan };

/** Tim's scenes that no job tab shows (supplier research, crew moves); the rest ARE the job tabs' views. */
function timRequests(world: BusinessWorld, projectId: string): Array<[string, SceneRequest]> {
  const out: Array<[string, SceneRequest]> = [['Tim · supplier research', { intent: 'evidence', projectId }]];
  if (world.quotes.some((q) => q.projectId === projectId && q.evidenceId === 'E-09')) out.push(['Tim · the Pine Belt quote', { intent: 'evidence', projectId, evidenceIds: ['E-09'] }]);
  if (projectId === 'P-03') out.push(['Tim · borrow 2 from Oakwood', { intent: 'workforce_move', projectId, fromProjectId: 'P-02', workers: 2 }], ['Tim · borrow 2 from Lakeview', { intent: 'workforce_move', projectId, fromProjectId: 'P-04', workers: 2 }]);
  if (projectId === 'P-01') out.push(['Tim · borrow 1 from Lakeview', { intent: 'workforce_move', projectId, fromProjectId: 'P-04', workers: 1 }]);
  return out;
}

function screensOf(world: BusinessWorld, projectIds = world.projects.map((p) => p.id)): Screen[] {
  const out: Screen[] = [];
  for (const id of projectIds) {
    const p = world.projects.find((x) => x.id === id)!;
    for (const tab of TABS) for (const v of jobTabViews(world, id, tab, DESK)) out.push({ where: `${p.name} › ${TAB_LABEL[tab]} › ${v.label}`, plan: v.plan });
    for (const [name, req] of timRequests(world, id)) {
      const g = composeScene(world, req, DESK);
      // A scene must never vanish because its words don't fit the stage (the gate would refuse it silently).
      const tooLong = g.violations.find((v) => v.code.startsWith('HEADLINE') || v.code.startsWith('EYEBROW'));
      if (!g.ok && tooLong) throw new Error(`${p.name} › ${name}: ${tooLong.message}`);
      if (g.ok) out.push({ where: `${p.name} › ${name}`, plan: g.plan });
    }
  }
  return out;
}

function overviewOf(world: BusinessWorld, projectId: string): { brief: string; next: string } {
  const p = world.projects.find((x) => x.id === projectId)!;
  const insight = projectInsight(p, { schedule: world.schedule, crews: world.crews, orders: world.orders, timezone: world.timezone, budgets: world.budgets });
  return { brief: insight.text, next: p.lifecycle !== 'completed' && p.nextMilestone && p.nextMilestoneDate ? overviewCopy.next(p.nextMilestone, p.nextMilestoneDate, world.timezone) : '' };
}

const ALL: Array<{ name: string; world: BusinessWorld; projectIds: string[] }> = [
  { name: 'demo', world: demoWorld, projectIds: demoWorld.projects.map((p) => p.id) },
  ...EDGE_WORLDS,
];

describe('every line on every screen follows the voice rules', () => {
  it.each(ALL.map((w) => [w.name, w] as const))('%s', (_name, w) => {
    const problems: string[] = [];
    for (const s of screensOf(w.world, w.projectIds)) {
      const lines = screenLines(s.plan);
      for (const t of lines.sentences) for (const p of copyProblems(t, 'sentence')) problems.push(`${s.where}: "${t}" — ${p}`);
      for (const t of lines.titles) for (const p of copyProblems(t, 'title')) problems.push(`${s.where}: "${t}" — ${p}`);
      for (const t of lines.labels) for (const p of copyProblems(t, 'label')) problems.push(`${s.where}: "${t}" — ${p}`);
      // A headline is ONE sentence that may wrap — never two fragments stacked.
      const h = s.plan.headline.join(' ');
      if (/[.!?]\s/.test(h)) problems.push(`${s.where}: headline "${h}" — more than one sentence`);
      // Not every line starts with "Your" (founder fix #4).
      const yours = lines.sentences.filter((t) => /^Your\b/.test(t)).length;
      if (yours > 2) problems.push(`${s.where}: ${yours} sentences start with "Your"`);
      // A card never repeats what the headline already says.
      const words = (t: string) => new Set(t.toLowerCase().match(/[a-z]{4,}/g) ?? []);
      const head = words(h);
      if (s.plan.visual.primitive === 'evidence-list') {
        for (const i of s.plan.visual.items) {
          const d = [...words(i.detail ?? '')];
          if (d.length >= 3 && d.filter((x) => head.has(x)).length / d.length >= 0.6) problems.push(`${s.where}: card "${i.detail}" repeats the headline`);
        }
      }
    }
    for (const id of w.projectIds) {
      const o = overviewOf(w.world, id);
      for (const p of copyProblems(o.brief, 'sentence')) problems.push(`Overview ${id}: "${o.brief}" — ${p}`);
      for (const p of copyProblems(o.next, 'label')) problems.push(`Overview ${id}: "${o.next}" — ${p}`);
    }
    expect(problems).toEqual([]);
  });
});

describe('facts that are not confirmed are never stated as certain', () => {
  it.each(ALL.map((w) => [w.name, w] as const))('%s', (_name, w) => {
    const unconfirmed = w.world.quotes.filter((q) => !(q.availability === 'confirmed' && q.specMatch === 'confirmed'))
      .map((q) => plainSupplier(q.supplierName ?? w.world.suppliers.find((v) => v.id === q.supplierId)?.name ?? ''));
    const bad: string[] = [];
    for (const s of screensOf(w.world, w.projectIds)) {
      for (const t of screenLines(s.plan).sentences) {
        if (unconfirmed.some((n) => n && t.includes(n)) && !/\b(would|could|if|haven't|hasn't|not|only|ask|quoted)\b|['’]d\b/i.test(t)) bad.push(`${s.where}: "${t}"`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('every tab shows the same figure for the same fact', () => {
  const textOf = (plan: CompositionPlan) => { const l = screenLines(plan); return [...l.sentences, ...l.titles, ...l.labels].join('\n'); };
  it.each([['demo', demoWorld], ['one-person crew', EDGE_WORLDS[0].world]] as const)('%s: the late delivery on Premier', (_name, world) => {
    const wait = delayCost(world, 'P-03')!;
    const c = compareSupplierOptions(world, 'P-03')!;
    const keep = c.options.find((o) => o.kind === 'current')!;
    const best = c.options.find((o) => o.id === c.bestId)!;
    expect(keep.idleCostCents).toBe(wait.costCents); // the comparison and the schedule price the wait the same way
    const view = (tab: JobTab, id: string) => jobTabViews(world, 'P-03', tab, DESK).find((v) => v.id === id)!.plan;
    for (const plan of [view('crew', 'who'), view('schedule', 'plan'), view('money', 'delay'), view('materials', 'options')]) expect(textOf(plan)).toContain(usd(wait.costCents));
    // Today's plan → if you wait → if you switch: one chain of numbers on Money and Materials.
    expect(view('money', 'baseline').hero?.note).toContain(usd(keep.profitCents));
    expect(view('money', 'delay').headline.join(' ')).toContain(usd(keep.profitCents));
    expect(view('money', 'switch').headline.join(' ')).toContain(usd(best.profitCents));
    expect(view('materials', 'options').headline.join(' ')).toContain(usd(best.profitCents - keep.profitCents));
    expect(textOf(view('materials', 'options'))).toContain(usd(c.baselineProfitCents));
    // Overview and Crew lead with the same sentence.
    expect(view('crew', 'who').headline.join(' ')).toBe(overviewOf(world, 'P-03').brief);
  });
});

describe('the founder-approved list', () => {
  const dir = path.join(__dirname, '__copy__');
  const approvedFile = path.join(dir, 'screen-copy.approved.txt');
  const receivedFile = path.join(dir, 'screen-copy.received.txt');
  const BODY = '════';

  function fullText(): string {
    const out: string[] = [];
    const section = (world: BusinessWorld, ids: string[]) => {
      for (const id of ids) {
        const p = world.projects.find((x) => x.id === id)!;
        const o = overviewOf(world, id);
        out.push('', `## ${p.name} › Overview`, `brief: ${o.brief}`, ...(o.next ? [`next: ${o.next}`] : []));
        for (const s of screensOf(world, [id])) out.push('', `## ${s.where}`, ...describePlan(s.plan));
      }
    };
    out.push(`${BODY} The six demo jobs ${BODY}`);
    section(demoWorld, demoWorld.projects.map((p) => p.id));
    out.push('', `${BODY} Odd cases (made-up jobs the demo never shows) ${BODY}`);
    for (const e of EDGE_WORLDS) { out.push('', `### ${e.name}`); section(e.world, e.projectIds); }
    return `${out.join('\n')}\n`;
  }

  it('every line matches what the founder approved', () => {
    const text = fullText();
    if (process.env.WRITE_APPROVED_COPY === '1') {
      fs.mkdirSync(dir, { recursive: true });
      const header = fs.existsSync(approvedFile) ? fs.readFileSync(approvedFile, 'utf8').split(BODY)[0] : '';
      fs.writeFileSync(approvedFile, header + text.slice(text.indexOf(BODY)));
      return;
    }
    const approved = fs.readFileSync(approvedFile, 'utf8');
    const body = approved.slice(approved.indexOf(BODY));
    if (body !== text) fs.writeFileSync(receivedFile, text);
    else if (fs.existsSync(receivedFile)) fs.unlinkSync(receivedFile);
    expect(text).toBe(body);
  });
});
