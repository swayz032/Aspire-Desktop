import fixture from '../../../../dev/magic-canvas-demo/demo_world.json';
import type { BusinessWorld } from '../businessWorld';
import { buildAgenda } from '../agenda';
import { agendaForTim, briefingLine, leadItem } from '../briefing';
import { findJargon } from '../copy';

const world = fixture as unknown as BusinessWorld;
const agenda = buildAgenda(world);

describe('Tim opening briefing (warm, plain, leads with what matters)', () => {
  it('opens like a person and goes straight to the top item', () => {
    expect(briefingLine(agenda)).toBe('Morning! Three things need you today, and the rest is on track. The roofing membrane for Premier Warehouse is running two days late.');
    expect(leadItem(agenda)?.subjectId).toBe('P-03');
  });

  it('says plainly when everything is fine', () => {
    const calm = { ...agenda, items: [], allGood: true };
    expect(briefingLine(calm)).toBe("Morning! Good news — nothing needs you today. Westbrook Roof Renewal is on track. Next up: final inspection on Friday, Dec 4.");
    expect(leadItem(calm)).toBeNull();
  });

  it('leads with what is new since the owner last heard the agenda', () => {
    const heard = agenda.items.filter((i) => i.subjectId !== 'P-05').map((i) => i.id);
    expect(briefingLine(agenda, heard)).toBe("Morning! Since we last talked, one new thing: Southgate Facility Roof starts Monday, Dec 7, and nobody is on it yet.");
    expect(leadItem(agenda, heard)?.subjectId).toBe('P-05');
  });

  it('says when nothing changed since last time', () => {
    const heard = agenda.items.map((i) => i.id);
    expect(briefingLine(agenda, heard)).toBe('Morning! Nothing new since we last talked. Three things are still open, starting with Premier Warehouse.');
  });

  it('greets by the time of day in the company time zone', () => {
    expect(briefingLine({ ...agenda, asOf: '2026-12-01T14:00:00-05:00' })).toMatch(/^Afternoon! /);
    expect(briefingLine({ ...agenda, asOf: '2026-12-01T19:30:00-05:00' })).toMatch(/^Evening! /);
  });

  it('gives Tim a compact agenda he can lead from', () => {
    const json = agendaForTim(agenda);
    expect(json.length).toBeLessThan(3000);
    const parsed = JSON.parse(json) as { items: Array<{ job: string; show: string | null; decision?: string }>; onTrack: string[] };
    expect(parsed.items.map((i) => i.job)).toEqual(['P-03', 'P-05', 'P-04']);
    expect(parsed.items[0].show).toBe('schedule P-03');
    expect(parsed.items[0].decision).toBe('Switch to Gulf Materials once they confirm they have it?');
  });

  it('on an all-good day hands Tim one look-ahead, not a list to tour', () => {
    const calm = { ...agenda, items: [], allGood: true, onTrack: ['Westbrook Roof Renewal is on track. Next up: final inspection on Friday, Dec 4.', 'Oakwood Commercial Roof is on track.'] };
    expect((JSON.parse(agendaForTim(calm)) as { onTrack: string[] }).onTrack).toEqual(['Westbrook Roof Renewal is on track. Next up: final inspection on Friday, Dec 4.']);
  });

  it('is plain English throughout', () => {
    for (const text of [briefingLine(agenda), briefingLine(agenda, agenda.items.map((i) => i.id))]) expect(findJargon(text)).toEqual([]);
  });
});
