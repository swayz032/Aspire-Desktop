// Spec P1-TIM r1.0 (2026-12-02) guard: Tim greets before the report, facts come from the records at runtime (never the
// prompt), honest status words, and his canvas tool can step through guided beats.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import fixture from '../../../../dev/magic-canvas-demo/demo_world.json';
import { buildAgenda } from '../agenda';
import { directoryForTim, greetingLine, orientLine } from '../briefing';
import type { BusinessWorld } from '../businessWorld';

const world = fixture as unknown as BusinessWorld;
const LAB = join(__dirname, '../../../../dev/test-tim-lab');
const prompt = readFileSync(join(LAB, 'prompt.md'), 'utf8');
const draft = JSON.parse(readFileSync(join(LAB, 'agent.draft.json'), 'utf8'));

describe('§3.2 greet before the report', () => {
  const asOf = '2026-12-01T08:00:00-05:00';
  it('the first words are a greeting and a warm-up question — no numbers, no agenda', () => {
    const g = greetingLine(asOf, 'America/New_York');
    expect(g).toMatch(/^(Morning|Hey, good morning)/);
    expect(g).toMatch(/\?$/);
    expect(g).not.toMatch(/\$|\d|late|need/i);
  });
  it('varies by time of day and never repeats a recent greeting', () => {
    expect(greetingLine('2026-12-01T15:00:00-05:00', 'America/New_York')).toMatch(/afternoon/i);
    const first = greetingLine(asOf, 'America/New_York');
    expect(greetingLine(asOf, 'America/New_York', { recent: [first] })).not.toBe(first);
  });
  it('a returning owner gets a welcome back, not a second morning greeting', () => {
    expect(greetingLine(asOf, 'America/New_York', { returning: true })).toMatch(/back|again/);
  });
  it('the orientation comes after, without the greeting word', () => {
    const o = orientLine(buildAgenda(world), [], world.timezone);
    expect(o).not.toMatch(/^(Morning|Afternoon|Evening)!/);
    expect(o.length).toBeGreaterThan(10);
  });
  it("Tim's agent opens with the greeting variable", () => {
    expect(draft.conversation_config.agent.first_message).toBe('{{greeting}}');
  });
});

describe('§2 / §3.4 no permanent facts in the prompt', () => {
  it('the directory is built from the records at runtime', () => {
    const d = JSON.parse(directoryForTim(world as never));
    expect(d.jobs).toContain('P-03 Premier Warehouse');
    expect(d.crews.some((c: string) => c.startsWith('C-03') && c.includes('P-03'))).toBe(true);
    expect(d.records.some((r: string) => r.startsWith('E-07'))).toBe(true);
  });
  it('the prompt carries no amounts, dates, job names or record codes', () => {
    expect(prompt).not.toMatch(/\$\d/);
    expect(prompt).not.toMatch(/\b(Premier|Westbrook|Oakwood|Lakeview|Southgate|Pinecrest|Gulf Materials'(?! quote)|Pine Belt)\b(?! Materials' quote)/);
    expect(prompt).not.toMatch(/\b[EPQOSC]-\d{2}\b/);
    expect(prompt).not.toMatch(/Dec \d/);
  });
  it('the prompt is concise (persona and policy, not choreography)', () => {
    expect(prompt.length).toBeLessThan(7000);
    expect(prompt).toContain('{{agenda}}');
    expect(prompt).toContain('{{directory}}');
  });
});

describe('§3.3 / §10 conversation and honesty', () => {
  it('walks the states and closes with a look-ahead', () => {
    for (const s of ['Welcome', 'Orient', 'Present', 'Recommend', 'Decision', 'Act or defer', 'Advance', 'Look ahead', 'Close']) expect(prompt).toContain(s);
  });
  it('never treats silence or a vague okay as approval', () => {
    expect(prompt).toMatch(/Silence or a vague "okay" after that question is NOT a yes/);
  });
  it('never claims pending work is handled', () => {
    expect(prompt).not.toMatch(/Close loops: "That's handled/);
    expect(prompt).toMatch(/Never say "that's handled"/);
  });
});

describe('guided beats', () => {
  it("Tim's canvas tool can step to the next beat, and its description carries the typed moves", () => {
    const cc = draft.conversation_config.agent.prompt.tools.find((t: { name: string }) => t.name === 'canvas_control');
    expect(cc.parameters.properties.action.enum).toContain('next_beat');
    expect(cc.description).toMatch(/next_beat/);
    expect(cc.description).toMatch(/present_evidence/);
  });
});
