/**
 * Guard (founder, 2026-12-01: "most of the components is not built — why do agents keep missing that part?").
 * The ledger's status must be TRUE in the code: a 'canvas' component's attributed file is loaded by the live canvas,
 * a 'lab' one by the Creative Director Lab, a rejected one by nothing. A disposition CSV can never pass this alone.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { COMPONENTS, NOT_BUILT_ALLOWLIST } from '@/lib/magicCanvas/componentRegistry';

const ROOT = resolve(__dirname, '../../../..');
const CANVAS_ENTRY = join(ROOT, 'components/service-hub/business/BusinessCanvas.web.tsx');
const LAB_ENTRY = join(ROOT, 'components/service-hub/business/CreativeLab.web.tsx');
const EXT = ['.web.tsx', '.web.ts', '.tsx', '.ts'];

function resolveImport(from: string, spec: string): string | null {
  const base = spec.startsWith('@/') ? join(ROOT, spec.slice(2)) : spec.startsWith('.') ? resolve(dirname(from), spec) : null;
  if (!base) return null;
  for (const candidate of [...EXT.map((e) => base + e), ...EXT.map((e) => join(base, `index${e}`))]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return existsSync(base) && statSync(base).isFile() ? base : null;
}

/** Every source file statically reachable from an entry (import / export-from / side-effect imports). */
function reachable(entry: string): Set<string> {
  const seen = new Set<string>();
  const stack = [entry];
  while (stack.length) {
    const file = stack.pop() as string;
    if (seen.has(file)) continue;
    seen.add(file);
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/g)) {
      if (/^import\s+type\b/.test(m[0]) || /^export\s+type\b/.test(m[0])) continue;
      const next = resolveImport(file, m[1]);
      if (next && !seen.has(next)) stack.push(next);
    }
  }
  return seen;
}

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '__tests__') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) sourceFiles(p, out);
    else if (/\.(tsx?|ts)$/.test(name)) out.push(p);
  }
  return out;
}

// Registries name sources without implementing them: only an implementing file counts as "built".
const ALL = [...sourceFiles(join(ROOT, 'components')), ...sourceFiles(join(ROOT, 'lib'))]
  .filter((f) => !/(Registry|titleEffects)\.ts$/.test(f));
const attributed = (id: number) => ALL.filter((f) => new RegExp(`21st\\.dev #${id}\\b`).test(readFileSync(f, 'utf8')));
const canvas = reachable(CANVAS_ENTRY);
const lab = reachable(LAB_ENTRY);

describe('Magic Canvas component ledger matches the code', () => {
  it('lists all 49 saved components exactly once', () => {
    expect(COMPONENTS).toHaveLength(49);
    expect(new Set(COMPONENTS.map((c) => c.id)).size).toBe(49);
  });

  it('only the allowlisted lab effects are unbuilt — and the allowlist may only shrink', () => {
    expect(NOT_BUILT_ALLOWLIST.length).toBeLessThanOrEqual(4);
    expect(COMPONENTS.filter((c) => c.status === 'not_built').map((c) => c.id).sort()).toEqual([...NOT_BUILT_ALLOWLIST].sort());
    expect(COMPONENTS.filter((c) => (c.decision === 'adopt' || c.decision === 'variant') && c.status === 'not_built')).toEqual([]);
  });

  it.each(COMPONENTS.filter((c) => c.status === 'canvas').map((c) => [c.id, c.name] as const))('#%s %s is loaded by the live canvas', (id) => {
    const files = attributed(id);
    expect(files.length).toBeGreaterThan(0);
    expect(files.some((f) => canvas.has(f))).toBe(true);
  });

  it.each(COMPONENTS.filter((c) => c.status === 'lab').map((c) => [c.id, c.name] as const))('#%s %s is loaded by the Creative Lab', (id) => {
    const files = attributed(id);
    expect(files.length).toBeGreaterThan(0);
    expect(files.some((f) => lab.has(f))).toBe(true);
  });

  it('rejected components are not in the code', () => {
    for (const c of COMPONENTS.filter((x) => x.status === 'rejected')) expect(attributed(c.id)).toEqual([]);
  });
});
