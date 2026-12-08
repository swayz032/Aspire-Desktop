// Builds Tim's dynamic-variable PLACEHOLDERS from the lab's real records — the values ElevenLabs uses when no live session
// supplies them (agent tests, the dashboard). Same functions the session route uses (server/routes/testTim.ts
// sessionBriefing), so tests see a real first session's data.
// Usage (from Aspire-desktop): npx tsx dev/visual-benchmark/tim-placeholders.ts  → writes dev/test-tim-lab/placeholders.json
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildAgenda } from '../../components/service-hub/business/agenda';
import { agendaForTim, briefingLine, directoryForTim, greetingLine, orientLine } from '../../components/service-hub/business/briefing';
import type { BusinessWorld } from '../../components/service-hub/business/businessWorld';

const here = join(process.cwd(), 'dev', 'test-tim-lab');
const world = JSON.parse(readFileSync(join(here, 'demo_world.json'), 'utf8')) as BusinessWorld;
const agenda = buildAgenda(world);
const vars = {
  greeting: greetingLine(agenda.asOf, world.timezone),
  orient_line: orientLine(agenda, [], world.timezone),
  briefing_line: briefingLine(agenda, [], world.timezone),
  agenda: agendaForTim(agenda),
  directory: directoryForTim(world as unknown as Parameters<typeof directoryForTim>[0]),
};
writeFileSync(join(here, 'placeholders.json'), `${JSON.stringify(vars, null, 2)}\n`);
console.log(JSON.stringify(Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, v.length]))));
