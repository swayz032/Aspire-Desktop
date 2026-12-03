/**
 * Service Calendar — adapted from the founder-supplied "Event Manager" calendar (2026-12-02), technique only:
 * a week-grid calendar with event chips. Changed to Aspire taste and the Magic Canvas rules:
 *   - READ-ONLY: no create/edit/delete/drag of events (schedule changes are governed actions — approval + receipt via
 *     the orchestrator, Laws 2/4), no shadcn/Radix/Tailwind, no filters/search/dialogs, no demo data;
 *   - shows ONLY the plan's dated points (`iso`), whole weeks Monday→Sunday covering them (≤ 3 weeks);
 *   - Service Hub dark stage, hairline grid, burnt orange only on the plan's accent day (#cc5500 fill, #e87836 text);
 *   - HANDS-FREE: Tim's beat k brings point k into focus (soft ring moves to that day); settled = the accent point.
 */
import React from 'react';
import { motion } from 'motion/react';
import { STAGE, EASE, type PresentationProps, type VisualOf } from './contract';
import { scopeToStage } from '../composition/scopeToStage';
import { typeVar } from '../composition/canvasType';

type Point = VisualOf<'timeline-track'>['points'][number];
const DAY_MS = 86_400_000;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const utc = (ymd: string) => Date.parse(`${ymd}T12:00:00Z`);
const ymdOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Whole Monday→Sunday weeks covering every dated point (max 3 weeks). Pure. */
export function calendarWeeks(points: readonly Point[]): string[][] {
  const days = points.map((p) => p.iso).filter((d): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  if (days.length === 0) return [];
  const first = utc(days[0]);
  const monday = first - (((new Date(first).getUTCDay() + 6) % 7) * DAY_MS);
  const weeks = Math.min(3, Math.floor((utc(days[days.length - 1]) - monday) / (7 * DAY_MS)) + 1);
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => ymdOf(monday + (w * 7 + d) * DAY_MS)));
}

export const serviceCalendarBeats = (v: { points: readonly unknown[] }) => Math.max(1, v.points.length);

export const serviceCalendarStyles = scopeToStage(`
.scn-cal { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.scn-cal-month { margin: 0; color: ${STAGE.text2}; font-size: ${typeVar('label')}; letter-spacing: .08em; text-transform: uppercase; font-weight: 600; }
.scn-cal-grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); border: 1px solid ${STAGE.hair}; border-radius: 16px; overflow: hidden;
  background: ${STAGE.glass}; box-shadow: inset 0 1px 0 rgba(255,255,255,.06); }
.scn-cal-wd { padding: 8px 12px; color: ${STAGE.text3}; font-size: ${typeVar('label')}; border-bottom: 1px solid ${STAGE.hair}; }
.scn-cal-day { position: relative; min-height: 88px; padding: 8px 8px 12px; border-top: 1px solid rgba(255,255,255,.06);
  border-left: 1px solid rgba(255,255,255,.06); display: flex; flex-direction: column; gap: 4px; }
.scn-cal-day:nth-child(7n + 1) { border-left: 0; }
.scn-cal-day[data-out="true"] .scn-cal-num { color: ${STAGE.muted}; }
.scn-cal-num { color: ${STAGE.text2}; font-size: ${typeVar('label')}; font-variant-numeric: tabular-nums; }
.scn-cal-ev { border-radius: 8px; padding: 4px 8px; background: rgba(255,255,255,.07); border: 1px solid ${STAGE.hair};
  color: ${STAGE.text}; font-size: ${typeVar('label')}; line-height: 1.3; overflow-wrap: anywhere; }
.scn-cal-ev[data-accent="true"] { background: rgba(204,85,0,.16); border-color: ${STAGE.accent}; }
.scn-cal-ev small { display: block; color: ${STAGE.text3}; font-size: ${typeVar('label')}; }
.scn-cal-ev[data-accent="true"] small { color: ${STAGE.accentText}; }
.scn-cal-focus { position: absolute; inset: 4px; border-radius: 12px; border: 2px solid rgba(255,255,255,.55); pointer-events: none; }
@container scn (max-height: 720px) { .scn-cal-day { min-height: 64px; } }
@container scn (max-height: 620px) { .scn-cal-day { min-height: 52px; padding: 4px 4px 8px; } .scn-cal-ev small { display: none; } }
`);

export function ServiceCalendar({ v, reduce, beat }: PresentationProps<'timeline-track'>) {
  const weeks = calendarWeeks(v.points);
  const accent = Math.max(0, v.points.findIndex((p) => p.accent));
  const focus = beat === undefined ? accent : Math.min(v.points.length - 1, Math.max(0, Math.floor(beat)));
  const focusDay = v.points[focus]?.iso;
  const month = weeks.length ? new Date(utc(weeks[0][3])).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
  const monthNum = weeks.length ? weeks[0][3].slice(0, 7) : '';
  return (
    <div className="scn-cal" data-qa="visual">
      {month && <p className="scn-cal-month">{month}</p>}
      <ol className="scn-cal-grid" role="list" aria-label={v.points.map((p) => `${p.date}: ${p.label}, ${p.sub}`).join('. ')}>
        {WEEKDAYS.map((d) => <li key={d} className="scn-cal-wd" aria-hidden="true">{d}</li>)}
        {weeks.flat().map((day) => {
          const events = v.points.filter((p) => p.iso === day);
          return (
            <li key={day} className="scn-cal-day" data-out={day.slice(0, 7) !== monthNum} aria-hidden="true">
              <span className="scn-cal-num">{Number(day.slice(8, 10))}</span>
              {events.map((p) => (
                <span key={p.key} className="scn-cal-ev" data-key={p.key} data-accent={p.accent}>{p.label}<small>{p.sub}</small></span>
              ))}
              {focusDay === day && (
                <motion.span layoutId="scn-cal-focus" className="scn-cal-focus"
                  transition={reduce ? { duration: 0 } : { duration: 0.42, ease: EASE }} />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
