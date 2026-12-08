// Parity: Service Lab engine (lib/serviceLab) vs Test Tim lab preview_delay (dev/test-tim-lab/tools.mjs).
// Both must agree on the verified P-03 arithmetic, including after a data mutation. Offline, no network.
// Run: npx tsx scripts/serviceLab/lab-parity.ts
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { delayInputsFromWorld, isDelayPreview, previewMaterialDelay, type WorldLike } from '../../lib/serviceLab/index';

async function main(): Promise<number> {
const lab = join(__dirname, '..', '..', 'dev', 'test-tim-lab');
// Plain ESM lab module (no type declarations) — loaded dynamically from this CommonJS script.
const { createTestTimTools } = (await import(pathToFileURL(join(lab, 'tools.mjs')).href)) as { createTestTimTools: (w: unknown) => { preview_delay: (a: { project_id: string }) => Promise<{ data: Record<string, number> }> } };
const base = JSON.parse(readFileSync(join(lab, 'demo_world.json'), 'utf8'));
const variants: Array<[string, (w: typeof base) => void]> = [
  ['fixture revision 1', () => {}],
  ['8 → 16 idle hours, revision 2', (w) => { w.delayScenario.affectedHoursPerWorker = 16; w.revision += 1; }],
];
let failures = 0;
for (const [label, mutate] of variants) {
  const w = structuredClone(base);
  mutate(w);
  const lab = (await createTestTimTools(w).preview_delay({ project_id: 'P-03' })).data;
  // The lab tool uses the scenario's precomputed fields for its narrative; recompute idle from inputs for a fair check.
  const labIdle = w.delayScenario.affectedWorkers * w.delayScenario.affectedHoursPerWorker * w.delayScenario.loadedRateCents;
  const p = previewMaterialDelay(delayInputsFromWorld(w as WorldLike, 'P-03')!);
  if (!isDelayPreview(p)) throw new Error('engine blocked');
  const engine = {
    idle: p.idleCostCents,
    premium: p.bestAlternative!.premiumCents,
    netAvoided: p.bestAlternative!.netAvoidedCents,
    acceptDelayProfit: p.options.find((o) => o.kind === 'current')!.profitCents,
    replaceProfit: p.options.find((o) => o.id === 'Q-01')!.profitCents,
  };
  const expected = {
    idle: labIdle,
    premium: lab.alternativePremiumCents,
    netAvoided: labIdle - lab.alternativePremiumCents,
    acceptDelayProfit: lab.baselineProfitCents - labIdle,
    replaceProfit: lab.baselineProfitCents - lab.alternativePremiumCents,
  };
  const ok = JSON.stringify(engine) === JSON.stringify(expected);
  // On the unmutated fixture the lab's own reported numbers must match too.
  const labReported = label.startsWith('fixture') ? { idle: lab.potentialIdleCostCents, netAvoided: lab.netPotentialAvoidedCostCents, acceptDelayProfit: lab.delayProfitCents, replaceProfit: lab.replacementProfitCents } : null;
  const reportedOk = !labReported || Object.entries(labReported).every(([k, v]) => engine[k as keyof typeof engine] === v);
  if (!ok || !reportedOk) failures += 1;
  console.log(`${ok && reportedOk ? 'PASS' : 'FAIL'}  ${label}  engine=${JSON.stringify(engine)}${ok ? '' : `  expected=${JSON.stringify(expected)}`}${reportedOk ? '' : `  labReported=${JSON.stringify(labReported)}`}`);
}
return failures;
}
main().then((f) => process.exit(f ? 1 : 0), (e) => { console.error(e); process.exit(2); });
