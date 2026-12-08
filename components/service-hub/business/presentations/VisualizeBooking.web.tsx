/**
 * Visualize Booking — adapted from "Visualize Booking" (InteractiveCalendar) by @ln-dev7, 21st.dev #2687.
 * Show time, primary presentation for the `timeline-track` primitive.
 *
 * Kept from the original (its signature): the calendar of rounded day tiles (radius 16) with a booking marker in the
 * tile's corner, beside the "bookings" list whose rows read date, title and a supporting line, and the list's
 * staggered rise (opacity + 10px) as bookings arrive.
 * Adapted:
 *   - framer-motion → motion/react. The hover-only count morph and the grid/list toggle are dropped (no pointer-only
 *     behaviour, nothing to operate); calendar and bookings are shown together, stacked for the half-width stage.
 *   - The month grid with demo meetings → ONLY the plan's dated points. Days are the plan's own `date` labels, in the
 *     plan's order, spaced evenly (dates are never parsed, no in-between days or weekday headers are invented); points
 *     sharing a date label share a tile. The corner count becomes one marker per booking (no invented numbers).
 *   - Tim's beats: beat 0 = the days rise in and the first booking lands; each further beat lands the next booking
 *     (its row rises, its marker lands on its day — the one motion that links the two views), then holds. No timers.
 *   - Zinc palette → stage palette; orange only on the accent point (tile + marker + row bar fills #cc5500, sub text
 *     #e87836). Tailwind → `.scn-bk-` CSS on the type roles, stepping down with the stage height.
 *   - The tile strip repeats the list's dates, so it is hidden from screen readers; the ordered list carries the facts.
 *   - Reduced motion → the final state at once, same layout.
 */
import React from 'react';
import { motion } from 'motion/react';
import { scopeToStage } from '../composition/scopeToStage';
import { typeVar } from '../composition/canvasType';
import { EASE, STAGE, type BeatCount, type PresentationProps, type VisualOf } from './contract';
import { clampBeat, shownAt, timelineBeats, useBeatOrigin } from './timelineBeats';

type Point = VisualOf<'timeline-track'>['points'][number];
type BookedDay = { date: string; accent: boolean; bookings: { point: Point; index: number }[] };

/** Consecutive points with the same `date` label share one day (points arrive in date order). */
export function bookedDays(points: readonly Point[]): BookedDay[] {
  const days: BookedDay[] = [];
  points.forEach((point, index) => {
    const last = days[days.length - 1];
    if (last && last.date === point.date) {
      last.bookings.push({ point, index });
      last.accent = last.accent || point.accent;
    } else {
      days.push({ date: point.date, accent: point.accent, bookings: [{ point, index }] });
    }
  });
  return days;
}

const ROW_START = 0.16;
const ROW_STEP = 0.08;
const rowDelay = (index: number) => ROW_START + index * ROW_STEP;

export const visualizeBookingStyles = scopeToStage(`
.scn-bk { width: 100%; min-width: 0; --bk-tile: 92px; }
.scn-bk-days { display: grid; grid-template-columns: repeat(var(--days), minmax(0, var(--bk-tile))); gap: 8px; }
.scn-bk-day { position: relative; aspect-ratio: 1 / 1; border-radius: 16px; display: grid; place-items: center; padding: 8px; box-sizing: border-box;
  background: ${STAGE.glass}; box-shadow: inset 0 0 0 1px ${STAGE.hair}, inset 0 1px 0 rgba(255,255,255,.06); }
.scn-bk-day[data-accent="true"] { background: rgba(204,85,0,.14); box-shadow: inset 0 0 0 1px rgba(204,85,0,.85); }
.scn-bk-day-d { font-size: ${typeVar('itemTitle')}; font-weight: 500; letter-spacing: -0.02em; line-height: 1.1; color: ${STAGE.text}; text-align: center; font-variant-numeric: tabular-nums;
  overflow-wrap: break-word; min-width: 0; }
.scn-bk-pips { position: absolute; right: 8px; bottom: 8px; display: flex; gap: 4px; }
.scn-bk-pip { display: block; width: 7px; height: 7px; border-radius: 50%; background: ${STAGE.muted}; }
.scn-bk-pip[data-accent="true"] { background: ${STAGE.accent}; }
.scn-bk-list { list-style: none; margin: 16px 0 0; padding: 0; border-radius: 16px; overflow: hidden;
  background: ${STAGE.glass}; box-shadow: inset 0 0 0 1px ${STAGE.hair}, inset 0 1px 0 rgba(255,255,255,.06); }
.scn-bk-row { position: relative; display: grid; grid-template-columns: 64px minmax(0, 1fr); column-gap: 16px; align-items: baseline; padding: 12px 16px; }
.scn-bk-row + .scn-bk-row { box-shadow: inset 0 1px 0 rgba(255,255,255,.1); }
.scn-bk-row[data-accent="true"] { background: rgba(204,85,0,.07); }
.scn-bk-row[data-accent="true"]::before { content: ""; position: absolute; left: 0; top: 8px; bottom: 8px; width: 2px; border-radius: 0 2px 2px 0; background: ${STAGE.accent}; }
.scn-bk-d { grid-column: 1; grid-row: 1; font-size: ${typeVar('label')}; line-height: 1.4; color: ${STAGE.text3}; white-space: nowrap; font-variant-numeric: tabular-nums; }
.scn-bk-l { grid-column: 2; grid-row: 1; font-size: ${typeVar('lead')}; font-weight: 500; line-height: 1.3; color: ${STAGE.text}; overflow-wrap: break-word; }
.scn-bk-s { grid-column: 2; grid-row: 2; margin-top: 4px; font-size: ${typeVar('support')}; line-height: 1.4; color: ${STAGE.text3}; overflow-wrap: break-word; }
.scn-bk-row[data-accent="true"] .scn-bk-s { color: ${STAGE.accentText}; }
@container scn (max-height: 880px) {
  .scn-bk { --bk-tile: 84px; }
}
@container scn (max-height: 720px) {
  .scn-bk { --bk-tile: 72px; }
  .scn-bk-list { margin-top: 12px; }
  .scn-bk-row { padding: 12px 16px; }
}
@container scn (max-height: 620px) {
  .scn-bk { --bk-tile: 64px; }
  .scn-bk-list { margin-top: 8px; }
  .scn-bk-row { padding: 8px 16px; }
  .scn-bk-pips { right: 4px; bottom: 4px; }
}
@container scn (max-height: 560px) {
  .scn-bk { --bk-tile: 60px; }
  .scn-bk-row { padding: 8px 12px; }
}
`);

const from = <T extends object>(reduce: boolean, initial: T): T | false => (reduce ? false : initial);

/** Tim's beats for this visual: one per point (beat 0 = the days appear and the first booking lands). */
export const visualizeBookingBeats: BeatCount<'timeline-track'> = timelineBeats;

export type VisualizeBookingPose = { beat: number; booked: boolean[] };

/** The pose for a beat (pure): the day tiles are the frame and always show; bookings land one per beat, in order. */
export function visualizeBookingPose(v: VisualOf<'timeline-track'>, beat?: number): VisualizeBookingPose {
  const b = clampBeat(v, beat);
  return { beat: b, booked: shownAt(v, b) };
}

export function VisualizeBooking({ v, reduce, beat }: PresentationProps<'timeline-track'>) {
  const days = bookedDays(v.points);
  const pose = visualizeBookingPose(v, beat);
  const origin = useBeatOrigin(pose.beat);
  // Entrance: the days rise in, then the bookings up to this beat land in order. A later beat: only the newly named
  // booking lands (its row rises, its marker lands on its day).
  const landAt = (i: number) => (origin.mount ? rowDelay(i) : i > origin.from ? 0.04 : 0);
  const t = (delay: number, duration: number) => (reduce ? { duration: 0 } : { delay, duration, ease: EASE });
  return (
    <div className="scn-bk" data-qa="visual" data-beat={pose.beat}>
      <div className="scn-bk-days" aria-hidden="true" style={{ ['--days' as string]: days.length }}>
        {days.map((d, i) => (
          <motion.div key={`${d.date}-${d.bookings[0].point.key}`} className="scn-bk-day" data-accent={d.accent}
            initial={from(reduce, { opacity: 0, y: 8 })} animate={{ opacity: 1, y: 0 }} transition={t(i * 0.06, 0.4)}>
            <span className="scn-bk-day-d">{d.date}</span>
            <span className="scn-bk-pips">
              {d.bookings.map(({ point, index }) => (
                <motion.i key={point.key} className="scn-bk-pip" data-accent={point.accent}
                  initial={from(reduce, { scale: 0 })} animate={{ scale: pose.booked[index] ? 1 : 0 }}
                  transition={t(pose.booked[index] ? landAt(index) + 0.14 : 0, 0.2)} />
              ))}
            </span>
          </motion.div>
        ))}
      </div>
      <ol className="scn-bk-list">
        {v.points.map((p, i) => {
          const shown = pose.booked[i];
          return (
            <motion.li key={p.key} className="scn-bk-row" data-accent={p.accent} data-shown={shown} aria-hidden={shown ? undefined : true}
              initial={from(reduce, { opacity: 0, y: 10 })} animate={{ opacity: shown ? 1 : 0, y: shown ? 0 : 10 }}
              transition={t(shown ? landAt(i) : 0, shown ? 0.42 : 0.2)}>
              <span className="scn-bk-d">{p.date}</span>
              <span className="scn-bk-l">{p.label}</span>
              <span className="scn-bk-s">{p.sub}</span>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}
