import {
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
