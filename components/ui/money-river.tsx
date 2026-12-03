/**
 * Money River — Sankey Money Flow Chart, a free piece by Code and Chill.
 * Full Saffra app, every page: https://codeandchill.store/templates/saffra?utm_source=21st&utm_medium=code
 */
import { motion } from "motion/react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

/* Saffra money river: a three-column flow (Sankey) of where money came from,
   which bucket it went to and what it was spent on. Switching the period
   morphs every ribbon to its new geometry; hover or focus a node to trace it. */

export interface RiverSource { id: string; label: string; value: number; color: string }
export interface RiverBucket { id: string; label: string; color: string }
export interface RiverCategory { id: string; label: string; bucket: string; value: number; color?: string }
export interface RiverPeriod { id: string; label: string; sources: RiverSource[]; categories: RiverCategory[] }

export interface RiverPick { id: string; label: string; col: 0 | 1 | 2; value: number }

export interface SaffraMoneyRiverProps {
  periods?: RiverPeriod[];
  /** the middle column; money left over flows into the last bucket */
  buckets?: RiverBucket[];
  defaultPeriod?: string;
  periodId?: string;
  compact?: boolean;
  retainedColor?: string;
  retainedLabel?: string;
  canPick?: (id: string) => boolean;
  layoutIdFor?: (id: string) => string | undefined;
  title?: string;
  subtitle?: string;
  currency?: string;
  locale?: string;
  height?: number;
  className?: string;
  onPick?: (node: RiverPick) => void;
}

interface FlowNode { id: string; label: string; value: number; col: 0 | 1 | 2; color: string }
interface FlowLink { from: string; to: string; value: number; color: string }
interface Geo {
  total: number;
  nodes: Record<string, { y: number; h: number; v: number }>;
  links: { sy: number; ty: number; w: number; v: number }[];
}

const C = (n: number) => `var(--saffra-c${n})`;

const DEFAULT_BUCKETS: RiverBucket[] = [
  { id: "needs", label: "Needs", color: C(2) },
  { id: "wants", label: "Wants", color: C(4) },
  { id: "work", label: "Studio", color: C(1) },
  { id: "future", label: "Future", color: C(3) },
];

const src = (clients: number, teo: number, other: number): RiverSource[] => [
  { id: "clients", label: "Client work", value: clients, color: C(1) },
  { id: "teo", label: "Teo’s share", value: teo, color: C(5) },
  { id: "other", label: "Interest & refunds", value: other, color: C(6) },
];
const cats = (v: number[]): RiverCategory[] =>
  [
    ["home", "Home & rent", "needs"], ["groceries", "Groceries", "needs"], ["transport", "Transport", "needs"],
    ["health", "Health", "needs"], ["eating", "Eating out", "wants"], ["fun", "Fun & shopping", "wants"],
    ["travel", "Travel", "wants"], ["subs", "Subscriptions", "wants"], ["studio", "Studio costs", "work"],
    ["tax", "Tax paid", "future"], ["pots", "Into pots", "future"],
  ].map(([id, label, bucket], i) => ({ id: id!, label: label!, bucket: bucket!, value: v[i] ?? 0 }));

const DEFAULT_PERIODS: RiverPeriod[] = [
  { id: "month", label: "Month", sources: src(6200, 1450, 85), categories: cats([1650, 520, 140, 90, 310, 260, 0, 62, 780, 1400, 900]) },
  { id: "quarter", label: "Quarter", sources: src(16800, 4350, 240), categories: cats([4950, 1580, 410, 260, 980, 840, 1450, 186, 2400, 3900, 2700]) },
  { id: "year", label: "Year", sources: src(58400, 17400, 920), categories: cats([19800, 6240, 1720, 1080, 3900, 3600, 6800, 744, 9600, 15200, 9000]) },
];

function build(p: RiverPeriod, buckets: RiverBucket[], compact: boolean, retainedColor?: string, retainedLabel?: string) {
  const income = p.sources.reduce((s, x) => s + x.value, 0);
  const spend = p.categories.reduce((s, x) => s + x.value, 0);
  const total = Math.max(income, spend);
  const last = buckets[buckets.length - 1]?.id ?? "";
  const sources = [...p.sources, { id: "__balance", label: compact ? "Cash out above receipts" : "From balance", value: Math.max(0, spend - income), color: C(6) }];
  const categories = [...p.categories, { id: "__kept", label: retainedLabel ?? (compact ? "Cash retained" : "Left in accounts"), color: retainedColor, bucket: last, value: Math.max(0, income - spend) }];
  const bucketVal: Record<string, number> = {};
  buckets.forEach((b) => { bucketVal[b.id] = 0; });
  categories.forEach((c) => { bucketVal[c.bucket] = (bucketVal[c.bucket] ?? 0) + c.value; });
  const colorOf = (b: string) => buckets.find((x) => x.id === b)?.color ?? C(6);
  const nodes: FlowNode[] = [
    ...sources.map((s) => ({ id: s.id, label: s.label, value: s.value, col: 0 as const, color: s.color })),
    ...buckets.map((b) => ({ id: b.id, label: b.label, value: bucketVal[b.id] ?? 0, col: 1 as const, color: b.color })),
    ...categories.map((c) => ({ id: c.id, label: c.label, value: c.value, col: 2 as const, color: c.color ?? colorOf(c.bucket) })),
  ];
  const links: FlowLink[] = [];
  if (compact && buckets.length === 1) {
    const direct = nodes.filter(node => node.col !== 1);
    sources.forEach(source => categories.forEach(category => links.push({
      from: source.id,
      to: category.id,
      value: total ? source.value * category.value / total : 0,
      color: category.color ?? colorOf(category.bucket),
    })));
    return { nodes: direct, links, total, income, spend };
  }
  sources.forEach((s) => buckets.forEach((b) => links.push({ from: s.id, to: b.id, value: total ? (s.value * (bucketVal[b.id] ?? 0)) / total : 0, color: s.color })));
  categories.forEach((c) => links.push({ from: c.bucket, to: c.id, value: c.value, color: c.color ?? colorOf(c.bucket) }));
  return { nodes, links, total, income, spend };
}

const GAP = 8;
function layout(nodes: FlowNode[], links: FlowLink[], H: number, gap: number): Geo {
  const cols = [0, 1, 2].map((c) => nodes.filter((n) => n.col === c));
  const total = Math.max(1, ...cols.map((c) => c.reduce((s, n) => s + n.value, 0)));
  const maxCount = Math.max(...cols.map((c) => c.filter((n) => n.value > 0.5).length));
  const k = (H - gap * Math.max(0, maxCount - 1)) / total;
  const g: Geo = { nodes: {}, links: [], total };
  cols.forEach((col) => {
    const live = col.filter((n) => n.value > 0.5);
    let y = (H - (live.reduce((s, n) => s + n.value * k, 0) + gap * Math.max(0, live.length - 1))) / 2;
    col.forEach((n) => {
      const h = n.value > 0.5 ? n.value * k : 0;
      g.nodes[n.id] = { y, h, v: n.value };
      y += h + (h ? gap : 0);
    });
  });
  const idx = (id: string) => nodes.findIndex((n) => n.id === id);
  const order = links.map((l, i) => ({ l, i }));
  const outOff: Record<string, number> = {};
  const inOff: Record<string, number> = {};
  const sy: number[] = [];
  const ty: number[] = [];
  [...order].sort((a, b) => idx(a.l.from) - idx(b.l.from) || idx(a.l.to) - idx(b.l.to)).forEach(({ l, i }) => {
    const o = outOff[l.from] ?? 0; sy[i] = (g.nodes[l.from]?.y ?? 0) + o; outOff[l.from] = o + l.value * k;
  });
  [...order].sort((a, b) => idx(a.l.to) - idx(b.l.to) || idx(a.l.from) - idx(b.l.from)).forEach(({ l, i }) => {
    const o = inOff[l.to] ?? 0; ty[i] = (g.nodes[l.to]?.y ?? 0) + o; inOff[l.to] = o + l.value * k;
  });
  g.links = links.map((l, i) => ({ sy: sy[i] ?? 0, ty: ty[i] ?? 0, w: l.value * k, v: l.value }));
  return g;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: Geo, b: Geo, t: number): Geo => ({
  total: lerp(a.total, b.total, t),
  nodes: Object.fromEntries(Object.entries(b.nodes).map(([id, n]) => {
    const o = a.nodes[id] ?? n;
    return [id, { y: lerp(o.y, n.y, t), h: lerp(o.h, n.h, t), v: lerp(o.v, n.v, t) }];
  })),
  links: b.links.map((l, i) => {
    const o = a.links[i] ?? l;
    return { sy: lerp(o.sy, l.sy, t), ty: lerp(o.ty, l.ty, t), w: lerp(o.w, l.w, t), v: lerp(o.v, l.v, t) };
  }),
});
const expoInOut = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2);
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** pushes stacked labels apart so no two overlap, staying inside [0, max] */
function relax(items: { id: string; c: number; h: number }[], max: number) {
  const list = [...items].sort((a, b) => a.c - b.c);
  const tops = list.map((p) => p.c - p.h / 2);
  for (let i = 1; i < list.length; i++) tops[i] = Math.max(tops[i]!, tops[i - 1]! + list[i - 1]!.h + 2);
  for (let i = list.length - 1; i >= 0; i--) {
    const lim = i === list.length - 1 ? max - list[i]!.h : tops[i + 1]! - list[i]!.h - 2;
    tops[i] = Math.max(0, Math.min(tops[i]!, lim));
  }
  return Object.fromEntries(list.map((p, i) => [p.id, tops[i]!]));
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

const STYLE = `
.saffra-river{--saffra-c1:#e09a12;--saffra-c2:#2c8c6c;--saffra-c3:#3f6ea8;--saffra-c4:#d4623c;--saffra-c5:#7d8f26;--saffra-c6:#8c8a82}
.saffra-plot{position:relative;width:100%}
.saffra-svg{display:block;overflow:visible}
.saffra-river-label{position:absolute;left:0;top:0;display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;padding:2px 4px;background:transparent;border:0;color:inherit;font:inherit;font-size:13px;line-height:1.2;max-width:176px}
.saffra-col-0{align-items:flex-end;text-align:right}
.saffra-col-1{align-items:center;flex-direction:row}
.saffra-tip{pointer-events:none;position:absolute;z-index:2;transform:translateX(-50%);display:grid;gap:3px;padding:8px 12px;background:#201f20;color:#fff;border-radius:8px;font-size:12px}
.saffra-materials{color:var(--mt-gold);font-weight:650}
.saffra-header,.saffra-summary{display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between}
.saffra-summary dd{margin:0}
.saffra-river-compact .saffra-col-0 b{font-size:clamp(16px,2vw,28px)}
@media(max-width:560px){.saffra-river-label{max-width:96px;font-size:11px}}
.dark .saffra-river{--saffra-c1:#f0ad2e;--saffra-c2:#4cc29b;--saffra-c3:#78a3e0;--saffra-c4:#f08a66;--saffra-c5:#a8bb4c;--saffra-c6:#a6a49e}
@keyframes saffra-river-grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes saffra-river-fade{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:no-preference){
.saffra-river-node{transform-box:fill-box;transform-origin:50% 50%;animation:saffra-river-grow .8s cubic-bezier(.16,1,.3,1) both}
.saffra-river-label{animation:saffra-river-fade .5s ease-out both}
}`;

export function SaffraMoneyRiver({
  periods = DEFAULT_PERIODS,
  buckets = DEFAULT_BUCKETS,
  defaultPeriod,
  periodId: controlledPeriod,
  compact = false,
  retainedColor,
  retainedLabel,
  canPick,
  layoutIdFor,
  title = "Money river",
  subtitle = "Where it came from, and where it went",
  currency = "EUR",
  locale = "en-IE",
  height = 360,
  className = "",
  onPick,
}: SaffraMoneyRiverProps) {
  const [periodId, setPeriodId] = useState(defaultPeriod ?? periods[0]?.id ?? "");
  const period = periods.find((p) => p.id === (controlledPeriod ?? periodId)) ?? periods[0] ?? DEFAULT_PERIODS[0]!;
  const data = useMemo(() => build(period, buckets, compact, retainedColor, retainedLabel), [period, buckets, compact, retainedColor, retainedLabel]);
  const { nodes, links } = data;
  const reduced = useReducedMotion();

  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [geo, setGeo] = useState<Geo | null>(null);
  const geoRef = useRef<Geo | null>(null);
  const [pour, setPour] = useState(0);
  const [hover, setHover] = useState<{ kind: "node" | "link"; id: string | number } | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; title: string; sub: string } | null>(null);
  const clipId = `saffra-river-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const money = useMemo(() => new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 }), [locale, currency]);
  const fmt = (v: number) => money.format(Math.round(v) + 0);
  const pct = (v: number) => `${Math.round(v * 100)}%`;

  const padT = 6;
  const H = height - padT * 2;
  const narrow = w > 0 && w < 560;
  const L = compact ? (narrow ? 3 : 12) : (narrow ? 70 : 128);
  const R = compact ? (narrow ? 112 : 178) : (narrow ? 104 : 176);
  const NW = compact ? 0 : 10;
  const inner = Math.max(30, w - L - R);
  const xs = [L, L + inner * (compact ? .12 : .5) - NW / 2, L + inner - NW];

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => { if (e) setW(Math.round(e.contentRect.width)); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // a new period: morph every node and ribbon from where it is now
  useEffect(() => {
    const next = layout(nodes, links, H, compact ? 11 : GAP);
    const prev = geoRef.current;
    if (!prev || reduced) { geoRef.current = next; setGeo(next); return; }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / (compact ? 480 : 900));
      const g = t >= 1 ? next : mix(prev, next, expoInOut(t));
      geoRef.current = g;
      setGeo(g);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [nodes, links, H, reduced, compact]);

  // entrance: a clip sweeps left to right and pours the ribbons in
  useEffect(() => {
    if (reduced) { setPour(1); return; }
    let raf = 0;
    const t0 = performance.now() + (compact ? 0 : 250);
    const step = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - t0) / (compact ? 520 : 1400)));
      setPour(easeInOut(t));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [reduced, compact]);

  const active = hover ?? (pinned ? { kind: "node" as const, id: pinned } : null);
  const lit = useMemo(() => {
    if (!active) return null;
    const ln = new Set<number>();
    const nd = new Set<string>();
    const colOf = (id: string) => nodes.find((x) => x.id === id)?.col;
    if (active.kind === "link") {
      const l = links[active.id as number];
      if (l) { ln.add(active.id as number); nd.add(l.from); nd.add(l.to); }
    } else {
      const id = active.id as string;
      nd.add(id);
      links.forEach((l, i) => { if (l.from === id || l.to === id) { ln.add(i); nd.add(l.from); nd.add(l.to); } });
      const col = colOf(id);
      if (col === 2) {
        const b = links.find((l) => l.to === id)?.from;
        links.forEach((l, i) => { if (l.to === b && l.value > 0.5) { ln.add(i); nd.add(l.from); } });
      }
      if (col === 0) {
        links.forEach((l, i) => {
          if (colOf(l.from) === 1 && links.some((m) => m.from === id && m.to === l.from && m.value > 0.5)) { ln.add(i); nd.add(l.to); }
        });
      }
    }
    return { ln, nd };
  }, [active, links, nodes]);

  const showTip = (e: ReactPointerEvent, t: string, sub: string) => {
    const r = box.current?.getBoundingClientRect();
    if (r) setTip({ x: e.clientX - r.left, y: e.clientY - r.top, title: t, sub });
  };
  const name = (id: string) => nodes.find((n) => n.id === id)?.label ?? id;
  const pick = (n: FlowNode) => {
    if (canPick && !canPick(n.id)) return;
    setPinned((p) => (p === n.id ? null : n.id));
    onPick?.({ id: n.id, label: n.label, col: n.col, value: n.value });
  };

  // label positions: side columns relax so none overlap, the middle sits on its node
  const labelTop = useMemo(() => {
    if (!geo) return {} as Record<string, number>;
    const side = (col: 0 | 2, h: number) =>
      relax(nodes.filter((n) => n.col === col && (geo.nodes[n.id]?.v ?? 0) > 0.5).map((n) => {
        const q = geo.nodes[n.id]!;
        return { id: n.id, c: padT + q.y + q.h / 2, h };
      }), height);
    const visibleOutputs = nodes.filter(n => n.col === 2 && n.value > 0.5).length;
    const outputHeight = compact ? Math.min(narrow ? 42 : 47, height / Math.max(1, visibleOutputs) - 2) : 36;
    return { ...side(0, narrow ? 30 : 36), ...side(2, outputHeight) };
  }, [geo, nodes, height, narrow, compact]);

  const ribbon = (i: number, l: FlowLink) => {
    const q = geo?.links[i];
    const a = nodes.find((n) => n.id === l.from);
    const b = nodes.find((n) => n.id === l.to);
    if (!q || !a || !b || q.w < 0.2) return "";
    const x1 = xs[a.col]! + NW, x2 = xs[b.col]!, mx = (x1 + x2) / 2;
    const startScale = compact && a.col === 0 ? .76 : 1;
    const y1 = padT + (1 - startScale) * H * .65 + q.sy * startScale;
    const y2 = padT + q.ty, ww = q.w;
    const bend = compact ? (x2 - x1) * .57 : mx - x1;
    const entry = x1 + bend, exit = x2 - bend;
    return `M${x1},${y1} C${entry},${y1} ${exit},${y2} ${x2},${y2} L${x2},${y2 + ww} C${exit},${y2 + ww} ${entry},${y1 + ww * startScale} ${x1},${y1 + ww * startScale} Z`;
  };

  const kept = data.income - data.spend;

  return (
    <section className={`saffra-river ${compact ? "saffra-river-compact" : ""} w-full max-w-4xl rounded-3xl border border-border bg-card p-5 text-card-foreground shadow-sm sm:p-6 ${className}`}>
      <style>{STYLE}</style>
      {!compact && <><header className="saffra-header mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <div className="flex rounded-full bg-muted p-1" role="group" aria-label="Period">
          {periods.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.id === period.id}
              onClick={() => { setPeriodId(p.id); setPinned(null); }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                p.id === period.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </header>

      <dl className="saffra-summary mb-5 grid grid-cols-3 gap-3">
        {[
          { k: "In", v: fmt(data.income) },
          { k: "Out", v: fmt(data.spend) },
          { k: kept >= 0 ? "Kept" : "From balance", v: fmt(Math.abs(kept)) },
        ].map((s) => (
          <div key={s.k} className="rounded-2xl bg-muted/60 px-3 py-2.5">
            <dt className="text-xs font-medium text-muted-foreground">{s.k}</dt>
            <dd className="text-base font-semibold tracking-tight tabular-nums sm:text-xl">{s.v}</dd>
          </div>
        ))}
      </dl></>}

      <div
        ref={box}
        className="saffra-plot relative w-full select-none"
        style={{ height }}
        onPointerLeave={() => { setHover(null); setTip(null); }}
      >
        <svg width={w} height={height} viewBox={`0 0 ${w || 1} ${height}`} className="saffra-svg block overflow-visible" role="img" aria-label={`Money flow for ${period.label}: ${fmt(data.income)} in, ${fmt(data.spend)} out`}>
          <defs>
            {compact && links.map((link, index) => <linearGradient key={index} id={clipId + '-stream-' + index} x1="0%" x2="100%">
              <stop offset="0%" stopColor={link.color} stopOpacity=".72" />
              <stop offset="55%" stopColor={link.color} />
              <stop offset="100%" stopColor={link.color} stopOpacity=".93" />
            </linearGradient>)}
            <clipPath id={clipId}><rect x="0" y="0" width={w * pour} height={height} /></clipPath>
          </defs>
          <g clipPath={`url(#${clipId})`}>
            {links.map((l, i) => (
              <path
                key={i}
                d={ribbon(i, l)}
                fill={compact ? 'url(#' + clipId + '-stream-' + i + ')' : l.color}
                stroke={compact ? l.color : undefined} strokeOpacity=".24" strokeWidth=".5"
                className="cursor-pointer transition-opacity duration-200"
                style={{ opacity: lit ? (lit.ln.has(i) ? 0.94 : 0.14) : compact ? (l.to === "materials" || l.to === "__kept" ? 0.88 : 0.69) : 0.32 }}
                onClick={() => { const target = nodes.find(node => node.id === l.to); if (target) pick(target); }}
                onPointerEnter={() => setHover({ kind: "link", id: i })}
                onPointerMove={(e) => {
                  const v = geo?.links[i]?.v ?? l.value;
                  showTip(e, `${name(l.from)} → ${name(l.to)}`, `${fmt(v)} · ${pct(v / (geo?.total || 1))} of the total`);
                }}
              />
            ))}
          </g>
          {nodes.map((n, i) => {
            const q = geo?.nodes[n.id];
            return (
              <rect
                key={n.id}
                className="saffra-river-node cursor-pointer transition-opacity duration-200"
                x={xs[n.col]}
                y={padT + (q?.y ?? 0)}
                width={NW}
                height={Math.max(0, q?.h ?? 0)}
                rx={NW / 2}
                fill={n.color}
                style={{ opacity: lit && !lit.nd.has(n.id) ? 0.3 : 1, animationDelay: `${i * 25}ms` }}
                onPointerEnter={() => setHover({ kind: "node", id: n.id })}
                onPointerMove={(e) => showTip(e, n.label, fmt(q?.v ?? n.value))}
                onClick={() => pick(n)}
              />
            );
          })}
        </svg>

        {geo && nodes.map((n, i) => {
          if (n.value <= 0 || (compact && n.col !== 2)) return null;
          const q = geo.nodes[n.id];
          if (!q) return null;
          const on = q.v > 0.5;
          const isLit = !lit || lit.nd.has(n.id);
          const value = n.col === 1 ? pct(q.v / (geo.total || 1)) : fmt(q.v);
          const top = n.col === 1 ? padT + q.y + q.h / 2 - 13 : labelTop[n.id] ?? 0;
          const left = n.col === 0 ? 0 : n.col === 1 ? xs[1]! + NW / 2 : xs[2]! + NW + (compact ? 15 : 8);
          const Label = !canPick || canPick(n.id) ? motion.button : motion.div;
          return (
            <Label
              key={n.id}
              layoutId={reduced ? undefined : layoutIdFor?.(n.id)}
              type="button"
              aria-label={`${n.label}: ${fmt(n.value)}`}
              aria-pressed={pinned === n.id}
              onPointerEnter={() => { setHover({ kind: "node", id: n.id }); setTip(null); }}
              onFocus={() => setHover({ kind: "node", id: n.id })}
              onBlur={() => setHover(null)}
              onClick={() => pick(n)}
              className={`saffra-river-label saffra-col-${n.col} ${n.id === "materials" ? "saffra-materials" : ""} absolute left-0 top-0 rounded-md text-left font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                n.col === 1
                  ? "flex h-[26px] items-center gap-1.5 whitespace-nowrap rounded-full bg-card pl-[7px] pr-[9px] text-xs text-foreground shadow-sm ring-1 ring-border"
                  : n.col === 0
                    ? "flex flex-col items-end text-right leading-tight"
                    : "flex items-baseline gap-1.5 whitespace-nowrap text-xs sm:text-[13px]"
              } ${isLit ? "" : "text-muted-foreground"}`}
              style={{
                visibility: on ? "visible" : "hidden",
                left,
                top,
                translate: n.col === 1 ? "-50% 0" : undefined,
                width: n.col === 0 ? L - 14 : undefined,
                animationDelay: `${compact ? i * 20 : 700 + i * 30}ms`,
              }}
            >
              {n.col === 1 ? (
                <>
                  <i className="size-2 rounded-full" style={{ background: n.color }} aria-hidden />
                  {n.label}
                  <b className="font-semibold text-muted-foreground tabular-nums">{value}</b>
                </>
              ) : n.col === 0 ? (
                <>
                  <span className="max-w-full truncate text-[11px] text-muted-foreground sm:text-xs">{n.label}</span>
                  <b className={`text-sm font-bold tracking-tight tabular-nums sm:text-[15px] ${isLit ? "text-foreground" : "text-muted-foreground"}`}>{value}</b>
                </>
              ) : (
                <>
                  <span className={isLit ? "text-foreground/80" : ""}>{n.label}</span>
                  <b className={`font-bold tabular-nums ${isLit ? "text-foreground" : "text-muted-foreground"}`}>{value}</b>
                </>
              )}
            </Label>
          );
        })}

        {tip && (
          <span
            role="presentation"
            className="saffra-tip pointer-events-none absolute z-10 flex -translate-x-1/2 flex-col rounded-xl border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg"
            style={{ left: Math.max(90, Math.min(w - 90, tip.x)), top: Math.max(0, tip.y - 62) }}
          >
            <b className="font-semibold">{tip.title}</b>
            <small className="text-muted-foreground">{tip.sub}</small>
          </span>
        )}
      </div>
    </section>
  );
}

export default SaffraMoneyRiver;

