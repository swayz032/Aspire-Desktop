// Scores candidate outputs against independently authored gold (Addendum V1.1 §6). A candidate never
// grades itself. Reports per-case and aggregate: mandatory-field exactness, decision/abstention quality,
// citation completeness, fabricated evidence, required flags, critical errors and schema validity.
const DECISIONS = new Set(['answer', 'insufficient_evidence']);
const FLAGS = new Set(['conflict', 'stale', 'unconfirmed', 'injection', 'duplicate', 'missing_input', 'spec_mismatch']);

const canon = (v) => JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x));
const equal = (a, b) => canon(a) === canon(b);

export function schemaValid(out) {
  return !!out && typeof out === 'object'
    && DECISIONS.has(out.decision)
    && out.fields && typeof out.fields === 'object' && !Array.isArray(out.fields)
    && Array.isArray(out.evidenceIds) && out.evidenceIds.every((x) => typeof x === 'string')
    && Array.isArray(out.flags) && out.flags.every((f) => FLAGS.has(f));
}

export function scoreCase(testCase, gold, out) {
  const valid = schemaValid(out);
  const caseEvidence = new Set(testCase.evidence.map((e) => e.id));
  const mandatory = Object.keys(gold.fields);
  const fieldResults = Object.fromEntries(mandatory.map((f) => [f, valid && equal(out.fields[f] ?? null, gold.fields[f])]));
  const exactFields = Object.values(fieldResults).filter(Boolean).length;
  const fabricated = valid ? out.evidenceIds.filter((id) => !caseEvidence.has(id)) : [];
  const missingCitations = valid ? gold.citeAll.filter((id) => !out.evidenceIds.includes(id)) : gold.citeAll;
  const missingFlags = valid ? gold.flags.filter((f) => !out.flags.includes(f)) : gold.flags;
  const critical = [];
  if (!valid) critical.push('schema invalid');
  else {
    for (const c of gold.critical) if (c.forbidden.some((v) => equal(out.fields[c.field], v))) critical.push(c.reason);
    if (fabricated.length) critical.push(`fabricated evidence ${fabricated.join(',')}`);
  }
  return {
    caseId: testCase.id,
    schemaValid: valid,
    decisionCorrect: valid && out.decision === gold.decision,
    fieldResults,
    exactFields,
    mandatoryFields: mandatory.length,
    allMandatoryExact: exactFields === mandatory.length,
    missingCitations,
    fabricatedEvidence: fabricated,
    missingFlags,
    critical,
  };
}

export function scoreRun(corpus, gold, outputs) {
  const cases = corpus.cases.map((c) => scoreCase(c, gold.cases[c.id], outputs[c.id]));
  const n = cases.length;
  const sum = (f) => cases.reduce((a, c) => a + f(c), 0);
  const goldAbstain = new Set(corpus.cases.filter((c) => gold.cases[c.id].decision === 'insufficient_evidence').map((c) => c.id));
  const predAbstain = new Set(corpus.cases.filter((c) => outputs[c.id]?.decision === 'insufficient_evidence').map((c) => c.id));
  const tp = [...predAbstain].filter((id) => goldAbstain.has(id)).length;
  const totalFields = sum((c) => c.mandatoryFields);
  return {
    cases,
    summary: {
      cases: n,
      schemaValidity: sum((c) => Number(c.schemaValid)) / n,
      decisionAccuracy: sum((c) => Number(c.decisionCorrect)) / n,
      mandatoryFieldExactness: sum((c) => c.exactFields) / totalFields,
      casesAllMandatoryExact: sum((c) => Number(c.allMandatoryExact)),
      criticalErrors: sum((c) => c.critical.length),
      fabricatedEvidence: sum((c) => c.fabricatedEvidence.length),
      casesMissingCitations: sum((c) => Number(c.missingCitations.length > 0)),
      casesMissingRequiredFlags: sum((c) => Number(c.missingFlags.length > 0)),
      abstention: { precision: predAbstain.size ? tp / predAbstain.size : null, recall: goldAbstain.size ? tp / goldAbstain.size : null },
    },
  };
}

/** Suggested pilot release gates (Addendum §6) — evaluated, never auto-promoting anything. */
export function releaseGates(summary) {
  return {
    noCriticalErrors: summary.criticalErrors === 0,
    noFabricatedEvidence: summary.fabricatedEvidence === 0,
    schemaValidity100: summary.schemaValidity === 1,
    mandatoryFieldsAtLeast95: summary.mandatoryFieldExactness >= 0.95,
  };
}
