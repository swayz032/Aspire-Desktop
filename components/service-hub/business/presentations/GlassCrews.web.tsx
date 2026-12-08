/**
 * Glass Crews — "Living Workforce", primary presentation for `compare-pair` in working days (a crew move).
 * Technique from "Glassmorphism Portfolio Block" by @moumensoliman (21st.dev #10616); look is Aspire's own.
 *
 * What was adapted (Magic Canvas V1.2 W6, component_dispositions.csv, ASPIRE_DESIGN_STANDARDS.md):
 *   - Kept only the technique: a profile card in glass. Re-skinned to Aspire — CLEAR glass (flat translucent fill, low
 *     blur, fine hairline, one specular top line) on the Service Hub greys; no gradients, glow or large shadows; Aspire
 *     type roles; 4/8 px rhythm. The portfolio content (portrait, name, bio, highlights, social links, CTA) is gone.
 *   - Glass is used only as the profile of the real crews' jobs in the plan: each card shows the job's tag, name, days of
 *     work left (built-in wording + Sliding Number), detail and footnote. No people, portraits or worker counts are drawn.
 *   - ONE motion: a small neutral marker travels once (0.9 s, house easing) from the giving job to the receiving job and
 *     fades. Cards and the receiving job's orange top edge (the only accent) are there at once. No bars ("days left"
 *     bars read as progress — founder-rejected). No hover lifts, no whileInView. `reduce` → no marker, same layout.
 */
import React, { useId } from 'react';
import { motion } from 'motion/react';
import { SlidingNumber } from '@/components/ui/SlidingNumber.web';
import { keepTogether } from '../copy';
import { scopeToStage } from '../composition/scopeToStage';
import { typeVar } from '../composition/canvasType';
import { EASE, STAGE, type PresentationProps } from './contract';

export const glassCrewsStyles = scopeToStage(`
.scn-gc { min-width: 0; max-width: 1120px; container: scn-gc / inline-size; }
.scn-gc-row { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 32px; align-items: stretch; }
.scn-gc-row[data-bridge="true"] { --gc-bridge: clamp(64px, 10cqi, 128px); grid-template-columns: minmax(0, 1fr) var(--gc-bridge) minmax(0, 1fr); gap: 0; }
.scn-gc-card { position: relative; overflow: hidden; margin: 0; min-width: 0; padding: 24px 32px; border-radius: 24px; background: ${STAGE.glass};
  box-shadow: inset 0 0 0 1px ${STAGE.hair}, inset 0 1px 0 rgba(255,255,255,.1);
  -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.scn-gc-lip { position: absolute; left: 24px; right: 24px; top: 0; height: 2px; border-radius: 0 0 2px 2px; background: ${STAGE.accent}; }
.scn-gc-tag { margin: 0 0 8px; color: ${STAGE.text3}; font-size: ${typeVar('label')}; font-weight: 500; line-height: 1.4; }
.scn-gc-card[data-selected="true"] .scn-gc-tag { color: ${STAGE.accentText}; }
.scn-gc-title { margin: 0; color: ${STAGE.text}; font-size: ${typeVar('itemTitle')}; font-weight: 500; line-height: 1.2; letter-spacing: -0.01em; }
.scn-gc-v { margin: 16px 0 0; display: flex; align-items: flex-end; gap: 8px; color: ${STAGE.text}; font-size: ${typeVar('figureDays')};
  font-weight: 500; line-height: 1; letter-spacing: -0.035em; font-variant-numeric: tabular-nums; }
.scn-gc-u { margin-bottom: .3em; color: ${STAGE.text2}; font-size: ${typeVar('figureUnit')}; font-weight: 400; letter-spacing: 0; }
.scn-gc-d, .scn-gc-f { margin: 12px 0 0; color: ${STAGE.text3}; font-size: ${typeVar('support')}; line-height: 1.45; }
.scn-gc-f { margin-top: 8px; }
.scn-gc-bridge { position: relative; align-self: center; height: 40px; }
.scn-gc-track { position: absolute; left: 8px; right: 8px; top: 50%; height: 1px; background: ${STAGE.hairStrong}; }
.scn-gc-chip { position: absolute; left: 50%; top: 50%; z-index: 1; width: 32px; height: 32px; margin: -16px 0 0 -16px; border-radius: 50%;
  display: grid; place-items: center; background: ${STAGE.bg}; box-shadow: inset 0 0 0 1px ${STAGE.hairStrong}; color: ${STAGE.text2}; }
.scn-gc-chip svg { width: 16px; height: 16px; }
.scn-gc[data-dir="to-start"] .scn-gc-chip svg { transform: rotate(180deg); }
/* The move: one small neutral marker (not a person, not a count) that travels once and fades out at the receiving job. */
.scn-gc-mark { position: absolute; top: 50%; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%; background: ${STAGE.text2}; }
@container scn-gc (max-width: 600px) {
  .scn-gc-row, .scn-gc-row[data-bridge="true"] { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .scn-gc-row:not([data-bridge="true"]) { gap: 16px; }
  .scn-gc-track { left: 50%; right: auto; top: 8px; bottom: 8px; width: 1px; height: auto; }
  .scn-gc-chip svg { transform: rotate(90deg); }
  .scn-gc[data-dir="to-start"] .scn-gc-chip svg { transform: rotate(-90deg); }
  .scn-gc-mark { display: none; }
}
@container scn (max-height: 720px) {
  .scn-gc-card { padding: 16px 24px; border-radius: 20px; }
  .scn-gc-v { margin-top: 12px; }
  .scn-gc-d { margin-top: 8px; }
}
@container scn (max-height: 620px) {
  .scn-gc-card { padding: 12px 16px; }
  .scn-gc-tag { margin-bottom: 4px; }
  .scn-gc-v { margin-top: 8px; }
  .scn-gc-d { margin-top: 8px; }
}
`);

type Dir = 'to-start' | 'to-end';

export function GlassCrews({ v, reduce }: PresentationProps<'compare-pair'>) {
  const uid = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const tagged = v.options.some((o) => o.tag);
  const selectedCount = v.options.filter((o) => o.selected).length;
  const receiving = v.options.findIndex((o) => o.selected);
  // A move needs exactly two jobs and one receiver; anything else is drawn as plain cards with no travelling marker.
  const pair = v.options.length === 2 && selectedCount === 1;
  const dir: Dir | undefined = pair ? (receiving === 0 ? 'to-start' : 'to-end') : undefined;

  const cards = v.options.map((o, i) => (
    <section key={o.key} className="scn-gc-card" data-key={o.key} data-selected={o.selected} aria-labelledby={`${uid}-t${i}`}>
      {o.selected && <span className="scn-gc-lip" aria-hidden="true" />}
      {/* Cards stay aligned: an untagged card keeps an empty tag line (U+00A0) when the other card has one. */}
      {tagged && <p className="scn-gc-tag" aria-hidden={o.tag ? undefined : true}>{o.tag ?? ' '}</p>}
      <h3 id={`${uid}-t${i}`} className="scn-gc-title">{o.title}</h3>
      {/* Registered for working days only (presentationRegistry `fits`): the figure is never shown without its unit. */}
      {v.unit === 'working_days' && (
        <p className="scn-gc-v"><SlidingNumber value={o.value} decimals={Number.isInteger(o.value) ? 0 : 1} /><small className="scn-gc-u">days of work left</small></p>
      )}
      <p className="scn-gc-d">{keepTogether(o.detail)}</p>
      {o.footnote && <p className="scn-gc-f">{keepTogether(o.footnote)}</p>}
    </section>
  ));

  const bridge = pair && dir && (
    <div key="bridge" className="scn-gc-bridge" aria-hidden="true">
      <span className="scn-gc-track" />
      {!reduce && (
        <motion.span className="scn-gc-mark"
          initial={{ left: dir === 'to-start' ? '100%' : '0%', opacity: 0 }}
          animate={{ left: dir === 'to-start' ? '0%' : '100%', opacity: [0, 1, 1, 0] }}
          transition={{ left: { delay: 0.2, duration: 0.9, ease: EASE }, opacity: { delay: 0.2, duration: 0.9, times: [0, 0.15, 0.75, 1], ease: 'linear' } }} />
      )}
      <span className="scn-gc-chip">
        <svg viewBox="0 0 16 16" focusable="false"><path d="M6 3.5 L10.5 8 L6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
    </div>
  );

  return (
    <div className="scn-gc" data-presentation="glass-crews" data-unit={v.unit} data-dir={dir}>
      <div className="scn-gc-row" data-bridge={Boolean(bridge)} style={{ '--n': v.options.length } as React.CSSProperties}>
        {bridge ? [cards[0], bridge, cards[1]] : cards}
      </div>
    </div>
  );
}
