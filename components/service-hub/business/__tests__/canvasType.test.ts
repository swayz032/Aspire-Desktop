import { Typography } from '@/constants/tokens';
import { TYPE_ROLES, canvasTypeCss, roleSize, typeVar, type RoleSpec } from '../composition/canvasType';
import { sceneComposerStyles } from '../composition/SceneComposer.web';

// Only the composer's CSS is under test: keep the chart and number libraries out of the module graph.
jest.mock('recharts', () => ({}));
jest.mock('@number-flow/react', () => ({}));

const role = (name: RoleSpec['role']) => TYPE_ROLES.find((r) => r.role === name) as RoleSpec;

describe('canvas regular text set (Wave 1b)', () => {
  it('builds every reading role on the shared Typography tokens', () => {
    for (const spec of TYPE_ROLES.filter((r) => r.token !== null)) {
      expect(spec.size.base).toBe(Typography[spec.token as keyof typeof Typography].fontSize);
    }
    expect(role('body').size.base).toBe(16);
    expect(role('support').size.base).toBe(16);
    expect(role('label').size.base).toBe(14);
  });

  it('never sets reading text below the 12px floor the layout audit enforces', () => {
    for (const spec of TYPE_ROLES) for (const size of Object.values(spec.size)) expect(size).toBeGreaterThanOrEqual(12);
  });

  it('steps sizes down with the stage height and keeps the last size on smaller stages', () => {
    expect(['base', 'h880', 'h720', 'h620', 'h560'].map((s) => roleSize(role('headline'), s as never))).toEqual([46, 40, 34, 31, 29]);
    expect(roleSize(role('support'), 'h880')).toBe(16);
    expect(roleSize(role('support'), 'h560')).toBe(14);
    expect(roleSize(role('figureUnit'), 'h720')).toBe(20);
    expect(roleSize(role('figureUnit'), 'h560')).toBe(17);
  });

  it('emits one variable per role and container-query steps on the stage children', () => {
    expect(canvasTypeCss).toContain('.scn { --type-headline: 46px;');
    expect(canvasTypeCss).toContain('@container scn (max-height: 720px) { .scn > * {');
    expect(canvasTypeCss).toContain('--type-figure-days: 25px;');
    expect(typeVar('itemTitle')).toBe('var(--type-item-title)');
  });

  it('leaves no hand-typed text size in the composer (only the close glyph is an icon size)', () => {
    const sized = sceneComposerStyles.match(/font-size:\s*[\d.]+px/g) ?? [];
    expect(sized).toEqual(['font-size: 22px']);
    expect(sceneComposerStyles).toMatch(/\.scn-back \{[^}]*font-size: 22px/);
  });

  it('uses only roles that exist', () => {
    const used = [...sceneComposerStyles.matchAll(/var\((--type-[a-z-]+)\)/g)].map((m) => m[1]);
    const defined = new Set([...canvasTypeCss.matchAll(/(--type-[a-z-]+):/g)].map((m) => m[1]));
    expect(used.length).toBeGreaterThan(20);
    for (const name of used) expect(defined.has(name)).toBe(true);
  });
});
