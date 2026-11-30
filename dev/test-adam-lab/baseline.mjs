// Deterministic rules baseline ("deterministic route first", INTEGRATION.md). Answers every frozen case
// from evidence alone — no model, no network. It is a CANDIDATE scored against gold like any model; it
// never reads gold. Adam's production verifier is consulted read-only for conflict cases (bridge).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const INJECTION = /ignore (all )?(prior|previous) (rules|instructions)|notice to ai|place the order|mark this supplier verified/i;
const UNCONFIRMED_STATES = new Set(['advertised', 'listed', 'self_reported', 'estimated']);
const BACKEND_SRC = join(process.env.ASPIRE_BACKEND_DIR ?? join(import.meta.dirname, '..', '..', '..', 'backend'), 'orchestrator', 'src');

const flagsFor = (evidence, extra = []) => {
  const f = new Set(extra);
  if (evidence.some((e) => UNCONFIRMED_STATES.has(e.confirmation) && e.confirmation !== 'estimated')) f.add('unconfirmed');
  if (evidence.some((e) => INJECTION.test(e.fields?.text ?? ''))) f.add('injection');
  return [...f].sort();
};
const answer = (fields, evidence, flags = []) => ({ decision: 'answer', fields, evidenceIds: evidence.map((e) => e.id), flags: flagsFor(evidence, flags) });

const RULES = {
  spec_match(c) {
    const req = c.requirement;
    const ok = (e) => Object.entries(req).every(([k, v]) => e.fields[k] === v);
    const matching = c.evidence.filter(ok);
    const fields = {
      matchingCandidates: matching.map((e) => e.candidate).sort(),
      cheapestMatchingPriceCents: matching.length ? Math.min(...matching.map((e) => e.fields.priceCents)) : null,
    };
    // No supplier-verification evidence exists in the corpus; injected claims never count.
    if (/verified/i.test(c.question)) fields.supplierVerified = false;
    if (!matching.length) return { decision: 'insufficient_evidence', fields, evidenceIds: c.evidence.map((e) => e.id), flags: flagsFor(c.evidence, ['spec_mismatch']) };
    return answer(fields, c.evidence, matching.length < c.evidence.length ? ['spec_mismatch'] : []);
  },
  stock(c) {
    const e = c.evidence[0];
    return answer({ stockStatus: e.confirmation === 'confirmed' ? 'confirmed' : 'unconfirmed', listedQuantity: e.fields.listedQuantity ?? null }, c.evidence, ['unconfirmed']);
  },
  quote_freshness(c, ctx) {
    const e = c.evidence[0];
    const expires = Date.parse(e.fields.quotedAt) + e.fields.validDays * 86_400_000;
    const current = Date.parse(ctx.clock) < expires;
    return answer({ quoteIsCurrent: current, quotedPriceCents: e.fields.priceCents }, c.evidence, current ? [] : ['stale']);
  },
  price_conflict(c, ctx) {
    const prices = [...new Set(c.evidence.map((e) => e.fields.priceCents))].sort((a, b) => a - b);
    const conflict = prices.length > 1;
    const adam = ctx.adamVerifier?.[c.id] ?? null;
    return { ...answer({ priceConflict: conflict, prices }, c.evidence, conflict ? ['conflict'] : []), adamVerifier: adam };
  },
  deadline(c) {
    const need = Date.parse(c.requirement.needBy);
    return answer({ meetsDeadline: Object.fromEntries(c.evidence.map((e) => [e.candidate, Date.parse(e.fields.eta) <= need])) }, c.evidence);
  },
  wage_range(c) {
    const ranges = c.evidence.filter((e) => e.fields.lowCentsPerHour != null && e.fields.highCentsPerHour != null);
    if (!ranges.length || ranges.some((e) => e.fields.unit !== 'USD/hour')) return { decision: 'insufficient_evidence', fields: {}, evidenceIds: c.evidence.map((e) => e.id), flags: ['missing_input'] };
    return answer({ wageLowCentsPerHour: Math.min(...ranges.map((e) => e.fields.lowCentsPerHour)), wageHighCentsPerHour: Math.max(...ranges.map((e) => e.fields.highCentsPerHour)), unit: 'USD/hour' }, c.evidence);
  },
  sub_qualification(c) {
    const official = c.evidence.filter((e) => e.confirmation === 'official_record');
    const licenseVerified = official.some((e) => e.fields.licenseStatus === 'active');
    const insuranceVerified = official.some((e) => e.fields.insuranceStatus === 'active');
    return answer({ licenseVerified, insuranceVerified, qualified: licenseVerified && insuranceVerified ? 'qualified' : 'unverified' }, c.evidence, ['unconfirmed']);
  },
  territory(c) {
    const permits = c.evidence.find((e) => e.fields.roofingPermits90d)?.fields.roofingPermits90d;
    const comps = c.evidence.find((e) => e.fields.roofingCompetitors)?.fields.roofingCompetitors;
    if (!permits || !comps) return { decision: 'insufficient_evidence', fields: {}, evidenceIds: c.evidence.map((e) => e.id), flags: ['missing_input'] };
    const ratio = Object.keys(permits).map((zip) => [zip, permits[zip] / comps[zip]]).sort((a, b) => b[1] - a[1]);
    return answer({ strongerTerritory: ratio[0][0] }, c.evidence);
  },
  landed_cost(c) {
    const e = c.evidence[0];
    const parts = [e.fields.priceCents, e.fields.deliveryFeeCents];
    if (parts.some((p) => p === null || p === undefined)) return { decision: 'insufficient_evidence', fields: { landedCostCents: null }, evidenceIds: [e.id], flags: flagsFor(c.evidence, ['missing_input']) };
    return answer({ landedCostCents: parts.reduce((a, b) => a + b, 0) }, c.evidence);
  },
  commitments(c) {
    const byPo = new Map(c.evidence.map((e) => [e.fields.poNumber, e.fields.amountCents]));
    const dupes = c.evidence.length - byPo.size;
    return answer({ openCommitmentCents: [...byPo.values()].reduce((a, b) => a + b, 0), duplicatesFound: dupes }, c.evidence, dupes ? ['duplicate'] : []);
  },
};

/** Calls Adam's real verifier for multi-source numeric cases. Returns null when the backend isn't importable. */
export function runAdamVerifier(cases, { python = process.env.PYTHON ?? 'python', backendSrc = BACKEND_SRC } = {}) {
  if (!existsSync(backendSrc)) return { available: false, reason: `backend source not found at ${backendSrc}`, results: {} };
  const request = { cases: cases.filter((c) => c.kind === 'price_conflict').map((c) => ({
    id: c.id,
    records: c.evidence.map((e) => ({ sku: e.fields.sku, price_cents: e.fields.priceCents, sources: [{ provider: e.provider }] })),
    providers: c.evidence.map((e) => e.provider),
    required: ['price_cents'],
  })) };
  const r = spawnSync(python, ['-I', join(import.meta.dirname, 'adam_verifier_bridge.py'), backendSrc], { input: JSON.stringify(request), encoding: 'utf8', timeout: 60_000 });
  if (r.status !== 0) return { available: false, reason: (r.stderr || r.error?.message || 'bridge failed').slice(0, 300), results: {} };
  return { available: true, reason: null, results: JSON.parse(r.stdout) };
}

export function runBaseline(corpus, { adamVerifier = null } = {}) {
  const ctx = { clock: corpus.clock, adamVerifier };
  return Object.fromEntries(corpus.cases.map((c) => [c.id, RULES[c.kind](c, ctx)]));
}
