import {
  OWNER_NOTE_DEBOUNCE_MS,
  composeCanvasScene,
  emitOwnerAction,
  leadCanvasScene,
  onOwnerAction,
  dispatchCanvasCommand,
  readCanvasContext,
  registerCanvasBridge,
  toCanvasCommand,
  type CanvasCommand,
} from '../canvasBridge';

describe('canvasBridge', () => {
  it('fails closed with CANVAS_UNAVAILABLE when no canvas engine is mounted', async () => {
    expect(await dispatchCanvasCommand({ action: 'focus', target_id: 'P-03' })).toEqual({ status: 'error', code: 'CANVAS_UNAVAILABLE' });
    expect(await readCanvasContext()).toEqual({ status: 'error', code: 'CANVAS_UNAVAILABLE' });
  });

  it('maps valid agent parameters onto CanvasScript commands', () => {
    expect(toCanvasCommand({ action: 'focus', target_id: 'P-03' })).toEqual({ action: 'focus', targetId: 'P-03' });
    expect(toCanvasCommand({ action: 'reveal', layer: 'materials' })).toEqual({ action: 'reveal', layer: 'materials' });
    // One move: open a project at a detail, whichever verb the agent picks.
    expect(toCanvasCommand({ action: 'focus', target_id: 'P-03', layer: 'budget' })).toEqual({ action: 'focus', targetId: 'P-03', layer: 'budget' });
    expect(toCanvasCommand({ action: 'reveal', layer: 'budget', target_id: 'P-03' })).toEqual({ action: 'reveal', layer: 'budget', targetId: 'P-03' });
    expect(toCanvasCommand({ action: 'focus', target_id: 'P-03', layer: '' })).toEqual({ action: 'focus', targetId: 'P-03' });
    // Present-but-invalid extras fail closed.
    expect(toCanvasCommand({ action: 'focus', target_id: 'P-03', layer: 'bank_accounts' })).toBeNull();
    expect(toCanvasCommand({ action: 'reveal', layer: 'budget', target_id: 'other tenant' })).toBeNull();
    expect(toCanvasCommand({ action: 'set_lens', lens: 'schedule' })).toEqual({ action: 'set_lens', lens: 'schedule' });
    expect(toCanvasCommand({ action: 'compare', target_ids: 'Q-01, Q-02' })).toEqual({ action: 'compare', targetIds: ['Q-01', 'Q-02'] });
    expect(toCanvasCommand({ action: 'present_evidence', target_ids: 'E-03' })).toEqual({ action: 'present_evidence', evidenceIds: ['E-03'] });
    expect(toCanvasCommand({ action: 'restore_view' })).toEqual({ action: 'restore_view' });
  });

  it('rejects unknown actions, layers, lenses and malformed IDs', () => {
    expect(toCanvasCommand({ action: 'execute_purchase' })).toBeNull();
    expect(toCanvasCommand({ action: 'reveal', layer: 'bank_accounts' })).toBeNull();
    expect(toCanvasCommand({ action: 'set_lens', lens: 'finance' })).toBeNull();
    expect(toCanvasCommand({ action: 'focus', target_id: '<script>' })).toBeNull();
    expect(toCanvasCommand({ action: 'compare', target_ids: 'Q-01' })).toBeNull();
    expect(toCanvasCommand({ action: 'compare', target_ids: 'Q-01,Q-01' })).toBeNull();
  });

  it('forwards to the mounted engine and returns its actual ack (never upgrades queued to applied)', async () => {
    const seen: CanvasCommand[] = [];
    const unregister = registerCanvasBridge({
      context: async () => ({ lens: 'jobs', subjectId: null, revision: 1 }),
      dispatch: async (command) => { seen.push(command); return { status: 'accepted', revision: 1 }; },
    });
    expect(await dispatchCanvasCommand({ action: 'focus', target_id: 'P-03' })).toEqual({ status: 'accepted', revision: 1 });
    expect(await dispatchCanvasCommand({ action: 'nope' })).toEqual({ status: 'error', code: 'INVALID_COMMAND' });
    expect(await readCanvasContext()).toEqual({ lens: 'jobs', subjectId: null, revision: 1 });
    expect(seen).toEqual([{ action: 'focus', targetId: 'P-03' }]);
    unregister();
    expect(await dispatchCanvasCommand({ action: 'focus', target_id: 'P-03' })).toEqual({ status: 'error', code: 'CANVAS_UNAVAILABLE' });
  });

  it('reports CANVAS_UNAVAILABLE when the engine throws', async () => {
    const unregister = registerCanvasBridge({
      context: async () => { throw new Error('boom'); },
      dispatch: async () => { throw new Error('boom'); },
    });
    expect(await dispatchCanvasCommand({ action: 'cancel' })).toEqual({ status: 'error', code: 'CANVAS_UNAVAILABLE' });
    expect(await readCanvasContext()).toEqual({ status: 'error', code: 'CANVAS_UNAVAILABLE' });
    unregister();
  });
});

describe('composeCanvasScene (internal scene signal — not a Tim command)', () => {
  it('forwards a valid crew-move signal and refuses anything else before the canvas sees it', async () => {
    const seen: unknown[] = [];
    const off = registerCanvasBridge({
      context: async () => ({}),
      dispatch: async () => ({ status: 'applied' }),
      compose: async (s) => { seen.push(s); return { status: 'applied' }; },
    });
    try {
      expect(await composeCanvasScene({ kind: 'workforce_move', toProjectId: 'P-03', fromProjectId: 'P-02', workers: 2 })).toEqual({ status: 'applied' });
      for (const bad of [
        { kind: 'execute_purchase' },
        { kind: 'workforce_move', toProjectId: 'other-tenant', fromProjectId: 'P-02', workers: 2 },
        { kind: 'workforce_move', toProjectId: 'P-03', fromProjectId: 'P-02', workers: 2.5 },
        { kind: 'workforce_move', toProjectId: 'P-03', fromProjectId: 'P-02', workers: 50 },
        null,
      ]) expect(await composeCanvasScene(bad)).toEqual({ status: 'error', code: 'INVALID_COMMAND' });
      expect(seen).toHaveLength(1);
    } finally { off(); }
  });
});

describe('leadCanvasScene (proactive Tim — the opening agenda item)', () => {
  it('fails closed without a canvas, validates the scene, then hands it to the canvas', async () => {
    expect(await leadCanvasScene({ intent: 'time_dependency', projectId: 'P-03' })).toEqual({ status: 'error', code: 'CANVAS_UNAVAILABLE' });
    const seen: unknown[] = [];
    const off = registerCanvasBridge({
      context: async () => ({}),
      dispatch: async () => ({ status: 'applied' }),
      lead: async (scene) => { seen.push(scene); return { status: 'applied' }; },
    });
    expect(await leadCanvasScene({ intent: 'time_dependency', projectId: 'P-03' })).toEqual({ status: 'applied' });
    expect(await leadCanvasScene({ intent: 'open', projectId: 'P-04' })).toEqual({ status: 'applied' });
    expect(await leadCanvasScene({ intent: 'delete_everything', projectId: 'P-03' })).toEqual({ status: 'error', code: 'INVALID_COMMAND' });
    expect(await leadCanvasScene({ intent: 'evidence', projectId: 'drop table' })).toEqual({ status: 'error', code: 'INVALID_COMMAND' });
    expect(seen).toEqual([{ intent: 'time_dependency', projectId: 'P-03' }, { intent: 'open', projectId: 'P-04' }]);
    off();
  });
});

describe('owner actions (Tim follows the owner)', () => {
  it('debounces a burst of clicks into the latest note, and unsubscribes cleanly', () => {
    jest.useFakeTimers();
    const notes: string[] = [];
    const off = onOwnerAction((n) => notes.push(n));
    emitOwnerAction('The owner opened Westbrook Roof Renewal.');
    emitOwnerAction('The owner opened Premier Warehouse.');
    jest.advanceTimersByTime(OWNER_NOTE_DEBOUNCE_MS);
    expect(notes).toEqual(['The owner opened Premier Warehouse.']);
    off();
    emitOwnerAction('The owner opened Oakwood Commercial Roof.');
    jest.advanceTimersByTime(OWNER_NOTE_DEBOUNCE_MS);
    expect(notes).toHaveLength(1);
    jest.useRealTimers();
  });
});
