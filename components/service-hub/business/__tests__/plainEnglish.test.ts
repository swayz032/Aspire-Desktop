/**
 * Plain English guard (founder, 2026-12-01): nothing the owner sees or hears from the Director, the wording module,
 * the agenda or the briefing may use insider jargon, clipped arrow shorthand or record codes.
 */
import fixture from '../../../../dev/magic-canvas-demo/demo_world.json';
import type { BusinessWorld } from '../businessWorld';
import * as copy from '../copy';
import { composeScene, type SceneRequest } from '../composition/director';
import type { CompositionPlan, VisualBlock } from '@/lib/magicCanvas/composition';

const world = fixture as unknown as BusinessWorld;
const DESK = { viewportWidth: 1440, reducedMotion: false };

/** Every string a composed scene puts on screen. */
function visibleText(plan: CompositionPlan): string[] {
  const v: VisualBlock = plan.visual;
  const out: string[] = [plan.scene, plan.eyebrow, ...plan.headline, copy.PROVENANCE_LABEL[plan.provenance], plan.caveat ?? '',
    plan.context?.text ?? '', plan.hero?.note ?? ''];
  if (v.primitive === 'proportion-donut') out.push(v.center.label, ...v.slices.map((s) => s.label));
  if (v.primitive === 'compare-pair') out.push(...v.options.flatMap((o) => [o.title, o.detail, o.footnote ?? '', o.tag ?? '']));
  if (v.primitive === 'timeline-track') out.push(...v.points.flatMap((p) => [p.date, p.label, p.sub]));
  if (v.primitive === 'evidence-list') out.push(...v.items.flatMap((i) => [i.tag, i.title, i.detail ?? '']));
  if (v.primitive === 'number-table') out.push(v.caption, ...v.rows.flatMap((r) => [r.label, r.value]));
  return out.filter(Boolean);
}

const variants: Array<[string, BusinessWorld]> = [['base', world]];
{
  const loss = structuredClone(world);
  loss.budgets.find((b) => b.projectId === 'P-04')!.uncommittedEtcCents += 3_000_000;
  const unpriced = structuredClone(world);
  unpriced.quotes.find((q) => q.id === 'Q-02')!.priceCents = null;
  const stale = structuredClone(world);
  stale.evidence.find((e) => e.id === 'E-09')!.asOf = '2026-11-19T08:00:00-05:00';
  variants.push(['loss', loss], ['unpriced', unpriced], ['stale', stale]);
}

describe('findJargon', () => {
  it.each([
    ['5 people idle 8 hrs', 'idle'], ['Mobilization planned', 'mobilization'], ['Margin checked at 31%', 'margin'],
    ['$2,000 above your profit floor', 'profit floor'], ['Cost forecast', 'forecast'], ['Commercial retrofit', 'retrofit'],
    ['Original ETA', 'ETA'], ['in stock and to spec', 'spec'], ['Open commitments', 'commitments'], ['ramp-up cost', 'ramp-up'],
    ['A dependency needs attention', 'dependency'], ['excludes overhead', 'overhead'], ['Synthetic research', 'synthetic'],
    ['Demo · What-if', 'what-if'], ['Decision preview', 'decision preview'], ['projected profit', 'projected'],
    ['E-08 · Alternative quote', 'record code'], ['profit $28,200 → better', 'arrow shorthand'], ['One shift at risk.', 'shift at risk'],
  ])('flags "%s"', (text, term) => {
    expect(copy.findJargon(text)).toContain(term);
  });

  it('passes plain sentences', () => {
    expect(copy.findJargon("If the delay holds, we'll have 5 people getting paid to wait for a day. That's $1,800.")).toEqual([]);
  });
});

describe('wording module is plain English', () => {
  it('every exported string and sentence builder output is clean', () => {
    const samples: string[] = [
      ...Object.values(copy.PROVENANCE_LABEL), ...Object.values(copy.MONEY), ...Object.values(copy.PROGRESS),
      copy.delaySentence({ workers: 5, hours: 8, waitCents: 180_000, profitAfterCents: 2_820_000, minimumCents: 2_800_000 }),
      copy.delaySentence({ workers: 1, hours: 4, waitCents: 18_000, profitAfterCents: -50_000, minimumCents: null }),
      copy.switchSentence({ supplier: 'Gulf Materials', extraCents: 23_000, profitAfterCents: 2_977_000, gainCents: 157_000 }),
      copy.switchSentence({ supplier: 'Pine Belt', extraCents: 10_000, profitAfterCents: 100, gainCents: 0 }),
      copy.switchConditions('Gulf Materials'), copy.missingBudget(['How much is still to spend?']),
      copy.crewBorrowSentence({ workers: 2, from: 'Oakwood Commercial Roof', sooner: '1.8 working days', later: '11 working days', extraCents: 62_687 }),
      copy.CREW.borrowPreview, copy.CREW.wrongSkills(['Crew D']), copy.CREW.lensSubtitle(16, 4), copy.CREW.lensSubtitle(1, 1),
      copy.materialsCopy.confirmFirst, copy.materialsCopy.compareCaveat,
      copy.MATERIALS.notConfirmed, copy.MATERIALS.yourOrder, copy.MATERIALS.waitingCost(180_000), copy.MATERIALS.noWaiting,
      copy.overviewCopy.next('Final inspection', '2026-12-04', 'America/New_York'),
    ];
    for (const s of samples) expect({ s, jargon: copy.findJargon(s) }).toEqual({ s, jargon: [] });
  });

  it('the delay sentence is a whole sentence, not shorthand', () => {
    expect(copy.delaySentence({ workers: 5, hours: 8, waitCents: 180_000, profitAfterCents: 2_820_000, minimumCents: 2_800_000 }))
      .toBe("If the delay holds, we'll have 5 people getting paid to wait for a day. That's $1,800, which still leaves $28,200 profit, $200 above your minimum.");
  });
});

describe('every composed scene speaks plain English', () => {
  const requests: SceneRequest[] = [];
  for (const p of world.projects) {
    requests.push({ intent: 'cost_composition', projectId: p.id }, { intent: 'compare_outcomes', projectId: p.id },
      { intent: 'time_dependency', projectId: p.id }, { intent: 'evidence', projectId: p.id },
      { intent: 'evidence', projectId: p.id, evidenceIds: ['E-09'] });
  }
  requests.push({ intent: 'workforce_move', projectId: 'P-03', fromProjectId: 'P-02', workers: 2 },
    { intent: 'workforce_move', projectId: 'P-03', fromProjectId: 'P-04', workers: 2 },
    { intent: 'workforce_move', projectId: 'P-01', fromProjectId: 'P-04', workers: 1 });

  it.each(variants)('%s world', (_name, w) => {
    let checked = 0;
    for (const req of requests) {
      const g = composeScene(w, req, DESK);
      if (!g.ok) continue;
      checked += 1;
      for (const text of visibleText(g.plan)) expect({ req: `${req.intent}:${req.projectId}`, text, jargon: copy.findJargon(text) }).toEqual({ req: `${req.intent}:${req.projectId}`, text, jargon: [] });
    }
    expect(checked).toBeGreaterThan(10);
  });
});

/**
 * Demo data is ours, so its readable text is held to the same rule: evidence notes show on the Files tab, scenario
 * assumptions show in the supplier view, and Tim reads all of it through his tools. Machine values (status enums such
 * as "synthetic" or "unconfirmed") and record IDs are not prose and are skipped.
 */
describe('demo data reads in plain English', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const labWorld: unknown = require('../../../../dev/test-tim-lab/demo_world.json');
  const PROSE_KEYS = new Set(['claim', 'assumptions', 'recommendation', 'definition', 'task', 'currentTask', 'nextMilestone', 'material', 'source', 'companyName', 'name']);
  const prose = (node: unknown, key = '', out: Array<[string, string]> = []): Array<[string, string]> => {
    if (typeof node === 'string') { if (PROSE_KEYS.has(key)) out.push([key, node]); }
    else if (Array.isArray(node)) node.forEach((n) => prose(n, key, out));
    else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) prose(v, k, out);
    return out;
  };
  it.each([['canvas demo world', fixture as unknown], ['Test Tim lab world', labWorld]])('%s', (_name, w) => {
    const found = prose(w);
    expect(found.length).toBeGreaterThan(30);
    expect(found.filter(([, text]) => copy.findJargon(text).length > 0)).toEqual([]);
  });
});
