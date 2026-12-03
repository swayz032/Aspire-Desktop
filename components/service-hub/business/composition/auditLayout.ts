/**
 * Post-render layout audit (Visual Direction Kit V1.0 §6 — "after layout"). Runs on the ACTUAL rendered scene in
 * the browser (lab / acceptance runs), never per frame in production. Reports concrete defects; a scene with
 * defects is not an approved visual. Checks: off-stage content, text/visual overlap, clipped text, small essential
 * text, low contrast, and anything covering the floating remote.
 */
export type LayoutDefect = {
  code: 'OFFSTAGE' | 'OVERLAP' | 'CLIPPED_TEXT' | 'SMALL_TEXT' | 'LOW_CONTRAST' | 'REMOTE_OVERLAP' | 'BODY_OVERFLOW' | 'CROWDED';
  detail: string;
};

/** Minimum breathing room between the top bar (breadcrumb + provenance) and the scene content. */
const MIN_TOP_CLEARANCE = 16;

type Box = { left: number; top: number; right: number; bottom: number };
const boxOf = (el: Element): Box => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
const overlapArea = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

function luminance(rgb: string): number | null {
  const m = rgb.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/);
  if (!m) return null;
  const c = [m[1], m[2], m[3]].map((v) => { const s = Number(v) / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

export function auditLayout(root: HTMLElement, { remote = null, stageBackground = 'rgb(27, 27, 29)' }: { remote?: Element | null; stageBackground?: string } = {}): LayoutDefect[] {
  const defects: LayoutDefect[] = [];
  const stage = boxOf(root);
  const parts = ['top', 'text', 'visual'].map((k) => [k, root.querySelector(`[data-qa="${k}"]`)] as const).filter((x): x is readonly [string, Element] => !!x[1]);

  for (const [k, el] of parts) {
    const b = boxOf(el);
    if (b.left < stage.left - 1 || b.right > stage.right + 1 || b.top < stage.top - 1 || b.bottom > stage.bottom + 1) defects.push({ code: 'OFFSTAGE', detail: `${k} extends beyond the stage` });
  }
  for (let i = 0; i < parts.length; i += 1) {
    for (let j = i + 1; j < parts.length; j += 1) {
      if (overlapArea(boxOf(parts[i][1]), boxOf(parts[j][1])) > 4) defects.push({ code: 'OVERLAP', detail: `${parts[i][0]} overlaps ${parts[j][0]}` });
    }
  }
  // Content that spills out of its body box (e.g. centred content taller than a short stage) is a defect even when it
  // does not yet collide with anything — it is what pushes text up under the breadcrumb or down under the remote.
  const body = root.querySelector('.scn-body');
  if (body) {
    const bb = boxOf(body);
    for (const child of Array.from(body.children)) {
      const c = boxOf(child);
      if (c.top < bb.top - 1 || c.bottom > bb.bottom + 1) defects.push({ code: 'BODY_OVERFLOW', detail: `${child.getAttribute('data-qa') ?? child.className} spills ${Math.round(Math.max(bb.top - c.top, c.bottom - bb.bottom))}px out of the scene body` });
    }
  }
  const top = parts.find(([k]) => k === 'top');
  if (top) {
    const t = boxOf(top[1]);
    for (const [k, el] of parts) {
      if (k === 'top') continue;
      const b = boxOf(el);
      const sharesColumn = Math.min(b.right, t.right) > Math.max(b.left, t.left);
      if (sharesColumn && b.top < t.bottom + MIN_TOP_CLEARANCE && b.bottom > t.top) defects.push({ code: 'CROWDED', detail: `${k} starts ${Math.round(b.top - t.bottom)}px under the top bar` });
    }
  }
  if (remote) {
    const r = boxOf(remote);
    for (const [k, el] of parts) if (overlapArea(boxOf(el), r) > 4) defects.push({ code: 'REMOTE_OVERLAP', detail: `${k} sits under the floating remote` });
  }
  const bg = luminance(stageBackground);
  for (const el of Array.from(root.querySelectorAll('h2, h3, p, li, td, caption, span, b, em, div'))) {
    const own = Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim().length > 0);
    if (!own) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || el.closest('[aria-hidden="true"]')) continue;
    // Screen-reader-only text is clipped on purpose (1px box / clip rect) — not a visual defect.
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1 || cs.clip.startsWith('rect(0')) continue;
    const label = (el.textContent ?? '').trim().slice(0, 40);
    const size = parseFloat(cs.fontSize);
    if (size < 12) defects.push({ code: 'SMALL_TEXT', detail: `"${label}" is ${size}px` });
    if ((el as HTMLElement).scrollWidth > (el as HTMLElement).clientWidth + 1 && cs.overflow !== 'visible') defects.push({ code: 'CLIPPED_TEXT', detail: `"${label}" is cut off` });
    const fg = luminance(cs.color);
    if (fg !== null && bg !== null) {
      const ratio = contrast(fg, bg);
      const large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) defects.push({ code: 'LOW_CONTRAST', detail: `"${label}" contrast ${ratio.toFixed(2)}:1` });
    }
  }
  return defects;
}
