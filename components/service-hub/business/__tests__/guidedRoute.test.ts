import fixture from '../../../../dev/magic-canvas-demo/demo_world.json';
import type { BusinessWorld } from '../businessWorld';
import { EMPTY_STATE, nextState, routeGuidedCommand, routeSceneSignal, visualLabel, type GuidedState } from '../composition/guidedRoute';

const world = fixture as unknown as BusinessWorld;
const OPEN_P03: GuidedState = { openId: 'P-03', selectedId: 'P-03', composedProjectId: null, composed: false };

describe('guided routing — Tim commands become composed scenes; everything else keeps the approved view', () => {
  it('budget → Money scene (any job), with the Money tab as the refusal fallback', () => {
    const r = routeGuidedCommand(world, { action: 'focus', targetId: 'P-01', layer: 'budget' }, EMPTY_STATE);
    expect(r).toEqual({ kind: 'compose', request: { intent: 'cost_composition', projectId: 'P-01' }, fallback: { kind: 'context', projectId: 'P-01', context: 'money' } });
  });

  it('compare quotes → Compare scene; refusal falls back to the supplier map with those quotes highlighted', () => {
    const r = routeGuidedCommand(world, { action: 'compare', targetIds: ['Q-01', 'Q-02'] }, EMPTY_STATE);
    expect(r).toEqual({ kind: 'compose', request: { intent: 'compare_outcomes', projectId: 'P-03' }, fallback: { kind: 'suppliers', projectId: 'P-03', highlight: ['Q-01', 'Q-02'] } });
    expect(routeGuidedCommand(world, { action: 'compare', targetIds: ['P-01', 'P-02'] }, EMPTY_STATE)).toEqual({ kind: 'reject', code: 'COMPARE_SUPPORTS_QUOTES_ONLY' });
  });

  it('schedule → Schedule scene only for the delay job; other jobs keep their Schedule tab', () => {
    expect(visualLabel(routeGuidedCommand(world, { action: 'reveal', layer: 'schedule', targetId: 'P-03' }, EMPTY_STATE), EMPTY_STATE)).toEqual({ intent: 'time_dependency', job: 'P-03' });
    expect(routeGuidedCommand(world, { action: 'reveal', layer: 'schedule', targetId: 'P-01' }, EMPTY_STATE)).toEqual({ kind: 'context', projectId: 'P-01', context: 'schedule' });
    // no target: the open job is the subject
    expect(visualLabel(routeGuidedCommand(world, { action: 'reveal', layer: 'schedule' }, OPEN_P03), OPEN_P03)).toEqual({ intent: 'time_dependency', job: 'P-03' });
  });

  it('evidence → Evidence scene owned by the quote/order\'s job, Files tab as fallback', () => {
    const r = routeGuidedCommand(world, { action: 'present_evidence', evidenceIds: ['E-08'] }, EMPTY_STATE);
    expect(r).toEqual({ kind: 'compose', request: { intent: 'evidence', projectId: 'P-03', evidenceIds: ['E-08'] }, fallback: { kind: 'context', projectId: 'P-03', context: 'files' } });
    expect(routeGuidedCommand(world, { action: 'present_evidence', evidenceIds: ['E-99'] }, EMPTY_STATE)).toEqual({ kind: 'reject', code: 'UNKNOWN_EVIDENCE' });
    // A quote or order ID resolves to the record about it (Tim said Q-02 for the Pine Belt quote → E-09).
    expect(routeGuidedCommand(world, { action: 'present_evidence', evidenceIds: ['Q-02'] }, EMPTY_STATE)).toEqual(
      { kind: 'compose', request: { intent: 'evidence', projectId: 'P-03', evidenceIds: ['E-09'] }, fallback: { kind: 'context', projectId: 'P-03', context: 'files' } });
    expect(routeGuidedCommand(world, { action: 'present_evidence', evidenceIds: ['O-03'] }, EMPTY_STATE)).toEqual(
      expect.objectContaining({ kind: 'compose', request: { intent: 'evidence', projectId: 'P-03', evidenceIds: ['E-07'] } }));
    // A project ID is not a record (its field report must be asked for by its E- ID)
    expect(routeGuidedCommand(world, { action: 'present_evidence', evidenceIds: ['P-03'] }, EMPTY_STATE)).toEqual({ kind: 'reject', code: 'UNKNOWN_EVIDENCE' });
  });

  it('suppliers stay on the map; plain focus opens the job profile; lenses and restore are unchanged', () => {
    expect(routeGuidedCommand(world, { action: 'reveal', layer: 'suppliers' }, EMPTY_STATE)).toEqual({ kind: 'suppliers', projectId: 'P-03', highlight: [] });
    expect(routeGuidedCommand(world, { action: 'focus', targetId: 'P-02' }, EMPTY_STATE)).toEqual({ kind: 'open', projectId: 'P-02' });
    expect(routeGuidedCommand(world, { action: 'focus', targetId: 'P-02', layer: 'people' }, EMPTY_STATE)).toEqual({ kind: 'context', projectId: 'P-02', context: 'crew' });
    expect(routeGuidedCommand(world, { action: 'set_lens', lens: 'workforce' }, EMPTY_STATE)).toEqual({ kind: 'lens', lens: 'workforce' });
    expect(routeGuidedCommand(world, { action: 'restore_view' }, OPEN_P03)).toEqual({ kind: 'restore' });
  });

  it('the supplier map is refused for a job with no alternatives (same rule as the canvas)', () => {
    expect(routeGuidedCommand(world, { action: 'focus', targetId: 'P-01', layer: 'suppliers' }, EMPTY_STATE)).toEqual({ kind: 'reject', code: 'NO_SUPPLIER_OPTIONS' });
    expect(routeGuidedCommand(world, { action: 'reveal', layer: 'suppliers', targetId: 'P-01' }, EMPTY_STATE)).toEqual({ kind: 'reject', code: 'NO_SUPPLIER_OPTIONS' });
  });

  it('a lens change with a job open shows that job\'s view of the lens (MC-44)', () => {
    const r = routeGuidedCommand(world, { action: 'set_lens', lens: 'schedule' }, OPEN_P03);
    expect(visualLabel(r, OPEN_P03)).toEqual({ intent: 'schedule_view', job: 'P-03' });
    expect(visualLabel(r, EMPTY_STATE)).toEqual({ intent: 'lens:schedule', job: null });
  });

  it('cancel steps back one level: closes a composed scene first, otherwise restores', () => {
    const composed = nextState(routeGuidedCommand(world, { action: 'focus', targetId: 'P-03', layer: 'budget' }, OPEN_P03), OPEN_P03);
    expect(composed).toEqual({ ...OPEN_P03, composed: true, composedProjectId: 'P-03' });
    expect(routeGuidedCommand(world, { action: 'cancel' }, composed)).toEqual({ kind: 'close_scene' });
    expect(nextState({ kind: 'close_scene' }, composed)).toEqual(OPEN_P03); // the exact prior view
    expect(routeGuidedCommand(world, { action: 'cancel' }, OPEN_P03)).toEqual({ kind: 'restore' });
  });

  it('fails closed on unknown jobs and unsupported actions', () => {
    expect(routeGuidedCommand(world, { action: 'focus', targetId: 'P-99', layer: 'budget' }, EMPTY_STATE)).toEqual({ kind: 'reject', code: 'UNKNOWN_TARGET' });
    expect(routeGuidedCommand(world, { action: 'reveal', layer: 'budget', targetId: 'P-99' }, EMPTY_STATE)).toEqual({ kind: 'reject', code: 'UNKNOWN_TARGET' });
    expect(routeGuidedCommand(world, { action: 'isolate', targetId: 'P-01' }, EMPTY_STATE)).toEqual({ kind: 'reject', code: 'NOT_SUPPORTED_YET' });
    expect(routeGuidedCommand(world, { action: 'reveal', layer: 'weather', targetId: 'P-01' }, EMPTY_STATE)).toEqual({ kind: 'reject', code: 'LAYER_NOT_AVAILABLE_YET' });
  });

  it('crew-move engine result → Crew move scene; unknown jobs are refused', () => {
    expect(visualLabel(routeSceneSignal(world, { kind: 'workforce_move', toProjectId: 'P-03', fromProjectId: 'P-02', workers: 2 }), EMPTY_STATE)).toEqual({ intent: 'workforce_move', job: 'P-03' });
    expect(routeSceneSignal(world, { kind: 'workforce_move', toProjectId: 'P-03', fromProjectId: 'P-77', workers: 2 })).toEqual({ kind: 'reject', code: 'UNKNOWN_TARGET' });
  });
});
