/**
 * Spatial Discovery — supplier alternatives for a project's late material (VISUAL_PLAYBOOKS:
 * "Reveal nearby bubbles, anchor quotes, compare two or three, restore").
 *   • map: the project plus one compact glass bubble per supplier option, coloured by whether it
 *     arrives before the shift that needs it (text says so too — never colour alone);
 *   • panel: the options side by side with price difference, arrival vs need-by, and the estimated
 *     project profit, the best estimate marked, assumptions one tap away. Preview only.
 */
import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { SupplierComparison, SupplierOption } from './supplierOptions';
import type { Camera } from './mapCamera';
import { planLifts } from './mapProjection';
import { MATERIALS } from './copy';

const EASE = [0.23, 1, 0.32, 1] as const;
export const usd = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const signedUsd = (cents: number) => (cents === 0 ? 'Same price' : `${cents > 0 ? '+' : '−'}${usd(Math.abs(cents))}`);
const day = (iso: string, tz: string) => new Date(iso).toLocaleDateString('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' });
const weekday = (iso: string, tz: string) => new Date(iso).toLocaleDateString('en-US', { timeZone: tz, weekday: 'short' });
const plainMaterial = (m: string) => {
  const core = m.replace(/^specified\s+/i, '').replace(/\s+package$/i, '');
  return core.charAt(0).toUpperCase() + core.slice(1);
};

/** The Map3DElement's current camera (for measured corrections). */
export function currentCamera(map: HTMLElement): Camera | null {
  const m = map as HTMLElement & { center?: { lat: number; lng: number; altitude?: number }; range?: number; tilt?: number; heading?: number };
  if (!m.center || typeof m.range !== 'number') return null;
  return { center: { lat: m.center.lat, lng: m.center.lng, altitude: m.center.altitude ?? 0 }, range: m.range, tilt: m.tilt ?? 60, heading: m.heading ?? 0 };
}

/**
 * De-overlap bubbles that sit close together: the lower card on screen stays put; any card that would
 * overlap one already placed gets a longer stem, lifting it while its ground point stays exact.
 * reset=true restores default stems.
 */
export function declutter(bubbles: Array<HTMLElement | null>, reset = false): void {
  const all = Array.from(document.querySelectorAll<HTMLElement>('.msb .msb-stem, .mcb .mcb-stem'));
  if (reset) { all.forEach((stem) => { stem.style.height = ''; }); return; }
  const items = bubbles
    .filter((b): b is HTMLElement => !!b)
    .map((b) => ({ glass: b.querySelector<HTMLElement>('.msb-glass, .mcb-glass'), stem: b.querySelector<HTMLElement>('.msb-stem, .mcb-stem') }))
    .filter((x): x is { glass: HTMLElement; stem: HTMLElement } => !!x.glass && !!x.stem)
    .map((x) => ({ ...x, rect: x.glass.getBoundingClientRect() }))
    .filter((x) => x.rect.width > 0);
  const lifts = planLifts(items.map(({ rect }) => ({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom })));
  items.forEach(({ stem }, i) => {
    if (lifts[i] > 0) stem.style.height = `${(parseFloat(getComputedStyle(stem).height) || 18) + lifts[i]}px`;
  });
  // Depth order: the lower a card sits on screen the nearer it is, so it draws in front and lifted
  // stems pass BEHIND it (never across its face). Hover raises above this; see JobsMap.
  items
    .map(({ glass, rect }) => ({ marker: glass.closest<HTMLElement>('gmp-marker-interactive'), bottom: rect.bottom }))
    .sort((a, z) => a.bottom - z.bottom)
    .forEach(({ marker }, rank) => {
      if (!marker) return;
      marker.dataset.depthZ = String(10 + rank);
      marker.style.zIndex = marker.dataset.depthZ;
    });
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) => {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

/** Imperative supplier bubble for the 3D map (marker content must be plain DOM). */
export function buildSupplierBubble(o: SupplierOption, tz: string, best: boolean): HTMLDivElement {
  const root = el('div', 'msb');
  root.dataset.id = o.id;
  root.dataset.tone = o.beforeNeed ? 'good' : 'risk';
  root.dataset.best = String(best);
  const glass = document.createElement('glass-surface');
  glass.className = 'msb-glass';
  for (const [k, v] of Object.entries({ material: 'regular', appearance: 'dark', radius: '14', tint: 'rgba(22,22,24,0.62)', bezel: '10' })) glass.setAttribute(k, v);
  const body = el('div', 'msb-body');
  const top = el('div', 'msb-top');
  top.append(el('span', 'msb-name', o.supplierName.replace(/\s*\(demo\)\s*$/i, '')), el('span', 'msb-price', usd(o.priceCents)));
  const line = el('span', 'msb-line');
  const dot = el('i', '');
  dot.setAttribute('aria-hidden', 'true');
  line.append(dot, document.createTextNode(`${o.kind === 'current' ? 'Arrives' : 'Could arrive'} ${weekday(o.arrives, tz)}${o.beforeNeed ? ' · in time' : ' · too late'}`));
  body.append(top, line);
  if (o.kind === 'current') body.append(el('span', 'msb-tag', 'Current order'));
  else if (best) body.append(el('span', 'msb-tag msb-tag-best', 'Best estimate'));
  glass.append(body);
  root.append(glass, el('span', 'msb-stem'), el('span', 'msb-ring'));
  return root;
}

type PanelProps = {
  comparison: SupplierComparison;
  projectName: string;
  tz: string;
  highlightIds: string[];
  onHover: (id: string | null) => void;
};

export function SupplierComparePanel({ comparison: c, projectName, tz, highlightIds, onHover }: PanelProps) {
  const reduce = useReducedMotion() ?? false;
  const [showAssumptions, setShowAssumptions] = useState(false);
  const t = (i: number) => (reduce ? { duration: 0.12 } : { duration: 0.36, delay: 0.1 + i * 0.06, ease: EASE });
  return (
    <motion.aside className="msc" aria-label={`Supplier options for ${projectName}`}
      initial={{ opacity: 0, x: reduce ? 0 : -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: reduce ? 0 : -12 }}
      transition={reduce ? { duration: 0.12 } : { duration: 0.4, ease: EASE }}>
      <header className="msc-head">
        <p className="msc-eyebrow">{projectName} · Materials</p>
        <h3>{plainMaterial(c.material)}</h3>
        <p className="msc-need">Needed for {c.needTask.toLowerCase()} on <b>{day(c.needBy, tz)}</b></p>
      </header>
      <ul className="msc-options">
        {c.options.map((o, i) => (
          <motion.li key={o.id} className="msc-option" data-best={o.id === c.bestId} data-tone={o.beforeNeed ? 'good' : 'risk'}
            data-highlight={highlightIds.includes(o.id)} initial={{ opacity: 0, y: reduce ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} transition={t(i)}
            onMouseEnter={() => onHover(o.id)} onMouseLeave={() => onHover(null)}>
            <div className="msc-row">
              <span className="msc-supplier">{o.supplierName.replace(/\s*\(demo\)\s*$/i, '')}</span>
              {o.kind === 'current' ? <span className="msc-tag">Current order</span> : o.id === c.bestId ? <span className="msc-tag msc-tag-best">Best estimate</span> : null}
            </div>
            <div className="msc-facts">
              <span><small>Price</small>{usd(o.priceCents)}<em>{o.kind === 'current' ? MATERIALS.yourOrder : signedUsd(o.priceDeltaCents)}</em></span>
              <span><small>{o.kind === 'current' ? 'Arrives' : 'Could arrive'}</small>{weekday(o.arrives, tz)}<em data-tone={o.beforeNeed ? 'good' : 'risk'}>{o.beforeNeed ? 'In time' : 'Too late'}</em></span>
              <span><small>{MATERIALS.expectedProfit}</small>{o.profitIsUpperBound ? '≤ ' : ''}{usd(o.profitCents)}<em>{o.idleCostCents ? MATERIALS.waitingCost(o.idleCostCents) : MATERIALS.noWaiting}</em></span>
            </div>
            {!o.confirmed && <p className="msc-note">{MATERIALS.notConfirmed}</p>}
          </motion.li>
        ))}
      </ul>
      <footer className="msc-foot">
        <button type="button" className="msc-assume" aria-expanded={showAssumptions} onClick={() => setShowAssumptions((v) => !v)}>
          {showAssumptions ? 'Hide' : 'Show'} the {c.assumptions.length} assumptions behind these estimates
        </button>
        {showAssumptions && <ul className="msc-assumptions">{c.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>}
        <p className="msc-note">Estimates from project records. Nothing has been ordered or sent.</p>
      </footer>
    </motion.aside>
  );
}
