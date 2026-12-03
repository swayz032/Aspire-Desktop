import { scopeToStage } from '../composition/scopeToStage';

describe('scopeToStage — composer rules outrank host-page element resets (VD-09 D4)', () => {
  it('prefixes every .scn-* selector, including comma lists and rules inside @container / @media blocks', () => {
    const css = `
.scn { position: absolute; }
.scn-sub { margin: 16px 0 0; }
.scn-body, .scn-body[data-layout="split"] { gap: 56px; }
.scn-opt[data-selected="true"] .scn-bar i { background: #cc5500; }
.scn[data-motion="none"] .scn-bar i { transition: none; }
@container scn (max-height: 880px) {
  .scn-top { top: 28px; }
  .scn-note { margin-top: 8px; } .scn-sub { margin-top: 14px; }
}`;
    const out = scopeToStage(css);
    expect(out).toContain('.scn { position: absolute; }');
    expect(out).toContain('.scn .scn-sub { margin: 16px 0 0; }');
    expect(out).toContain('.scn .scn-body, .scn .scn-body[data-layout="split"] { gap: 56px; }');
    expect(out).toContain('.scn .scn-opt[data-selected="true"] .scn-bar i');
    expect(out).toContain('.scn[data-motion="none"] .scn-bar i'); // already scoped — untouched
    expect(out).toContain('  .scn .scn-top { top: 28px; }');
    expect(out).toContain('.scn .scn-note { margin-top: 8px; } .scn .scn-sub { margin-top: 14px; }');
    // no selector may start with a bare .scn- any more
    expect(out).not.toMatch(/(^|[{},]\s*)\.scn-/m);
  });

  it('leaves declarations alone', () => {
    expect(scopeToStage('.scn-a { font-family: Inter, -apple-system; color: #fff; }')).toBe('.scn .scn-a { font-family: Inter, -apple-system; color: #fff; }');
  });
});
