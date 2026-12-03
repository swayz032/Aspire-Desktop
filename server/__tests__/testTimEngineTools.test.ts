/**
 * Test Tim engine-backed what-if tools: golden values from the Service Lab engine on the lab fixture,
 * ready-to-say money/dates, and fail-closed inputs.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createEngineTools } from '../routes/testTimEngineTools';
import { TEST_TIM_DATA_TOOLS } from '../routes/testTim';

const world = JSON.parse(readFileSync(join(__dirname, '..', '..', 'dev', 'test-tim-lab', 'demo_world.json'), 'utf8'));
const tools = createEngineTools(world);

describe('preview_crew_move', () => {
  it('2 workers Oakwood → Premier: both jobs, ramp-up cost in dollars (golden)', async () => {
    const r = await tools.preview_crew_move({ from_project_id: 'P-02', to_project_id: 'P-03', workers: 2 });
    expect(r.status).toBe('ok');
    expect(r.daysSooner).toEqual({ projectId: 'P-03', project: 'Premier Warehouse', workingDays: 1.8 });
    expect(r.daysLater).toEqual({ projectId: 'P-02', project: 'Oakwood Commercial Roof', workingDays: 11 });
    expect(r.rampUpCostCents).toBe(62687);
    expect(r.rampUpCostUsd).toBe('$626.87');
    expect(r.laborCostMovedUsd).toBe('$800');
    expect(r.summary).toBe('If 2 workers move from Oakwood Commercial Roof to Premier Warehouse: Premier Warehouse finishes about 1.8 working days sooner, Oakwood Commercial Roof about 11 working days later. It costs about $626.87 extra while they get up to speed.');
  });

  it('blocks unqualified crews and invalid input (fail closed)', async () => {
    const r = await tools.preview_crew_move({ from_project_id: 'P-04', to_project_id: 'P-03', workers: 1 });
    expect(r.status).toBe('blocked');
    expect(String(r.summary)).toMatch(/can't do/);
    expect((await tools.preview_crew_move({ from_project_id: 'P-02', to_project_id: 'P-02', workers: 1 })).code).toBe('INVALID_INPUT');
    expect((await tools.preview_crew_move({ from_project_id: 'P-99', to_project_id: 'P-03', workers: 1 })).code).toBe('UNKNOWN_PROJECT');
    expect((await tools.preview_crew_move({ from_project_id: 'P-02', to_project_id: 'P-03', workers: 2.5 })).code).toBe('INVALID_INPUT');
  });
});

describe('preview_schedule_change', () => {
  it('Premier waits for the membrane → Monday December 7, 3 working days to spare (golden)', async () => {
    const r = await tools.preview_schedule_change({ project_id: 'P-03', change: 'wait_for_delivery' });
    expect(r.status).toBe('ok');
    expect(r.moves).toEqual([expect.objectContaining({ task: 'Roof membrane installation', to: 'Monday, December 7 at 8 AM', workingDaysLater: 2 })]);
    expect(r.milestones).toEqual([expect.objectContaining({ project: 'Premier Warehouse', workingDaysToSpare: 3, atRisk: false, say: 'Roof membrane installation keeps 3 working days to spare' })]);
    expect(r.summary).toBe('Roof membrane installation can\'t start as planned — the roofing membrane package arrives Fri Dec 4 3 PM. Earliest start is Monday, December 7 at 8 AM. Roof membrane installation keeps 3 working days to spare.');
  });

  it('a 3-day slip on Westbrook pushes the inspection and puts the milestone at risk', async () => {
    const r = await tools.preview_schedule_change({ project_id: 'P-01', change: 'slip', working_days: 3 });
    expect((r.moves as unknown[]).length).toBe(2);
    expect(r.milestones).toEqual([expect.objectContaining({ atRisk: true, say: 'Final inspection would be 1 working day late' })]);
  });

  it('reassigning to an unqualified, busy crew is blocked with both projects named', async () => {
    const r = await tools.preview_schedule_change({ task_id: 'S-02', change: 'reassign', crew_id: 'C-04' });
    expect(r.status).toBe('blocked');
    expect(String(r.summary)).toMatch(/Oakwood Commercial Roof/);
    expect(String(r.summary)).toMatch(/Lakeview Exterior Renewal/);
  });

  it('fails closed on bad input', async () => {
    expect((await tools.preview_schedule_change({ change: 'slip' })).code).toBe('INVALID_INPUT');
    expect((await tools.preview_schedule_change({ project_id: 'P-01', change: 'cancel_job' })).code).toBe('INVALID_INPUT');
    expect((await tools.preview_schedule_change({ project_id: 'P-01', change: 'slip', working_days: 0 })).code).toBe('INVALID_INPUT');
  });
});

it('both tools are registered as Test Tim data tools', () => {
  expect(TEST_TIM_DATA_TOOLS).toEqual(expect.arrayContaining(['preview_crew_move', 'preview_schedule_change']));
});
