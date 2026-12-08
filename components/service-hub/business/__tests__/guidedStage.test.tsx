/**
 * @jest-environment jsdom
 */
// The app's guided stage (2026-12-03): Tim's lead opens the scene; while it is open Tim's commands go to it; while it is
// closed every command falls through to the manual map unchanged. Every guided scene renders real values.
import React from 'react';
import { demoWorld } from './_fixtures/screenCopy';
import { buildGuidedScene, GuidedStage, guidedStyles } from '../guided/GuidedStage.web';
import { setCanvasInterceptor, dispatchCanvasCommand, leadCanvasScene, registerCanvasBridge } from '@/lib/magicCanvas/canvasBridge';

jest.mock('@number-flow/react', () => ({
  __esModule: true,
  default: ({ value }: { value: number }) => require('react').createElement('span', null, String(value)),
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { renderToStaticMarkup } = require('react-dom/server.node') as { renderToStaticMarkup: (el: React.ReactElement) => string };

describe('Guided stage wiring', () => {
  it("Tim's opening lead falls through to the map: no guided scene opens until he asks for one", async () => {
    const leads: unknown[] = [];
    const unregister = registerCanvasBridge({
      context: async () => ({}),
      dispatch: async () => ({ status: 'applied' }),
      lead: async (scene) => { leads.push(scene); return { status: 'applied' }; },
    });
    const off = setCanvasInterceptor({ lead: () => null, dispatch: () => null });
    const ack = await leadCanvasScene({ intent: 'open', projectId: 'P-03' });
    off();
    unregister();
    expect(ack).toEqual({ status: 'applied' });
    expect(leads).toEqual([{ intent: 'open', projectId: 'P-03' }]);
  });

  it('with no guided scene open, commands fall through to the map engine unchanged', async () => {
    const got: unknown[] = [];
    const unregister = registerCanvasBridge({
      context: async () => ({}),
      dispatch: async (c) => { got.push(c); return { status: 'applied' }; },
    });
    const off = setCanvasInterceptor({ lead: () => null, dispatch: () => null });
    const ack = await dispatchCanvasCommand({ action: 'focus', target_id: 'P-03' });
    off();
    unregister();
    expect(ack).toEqual({ status: 'applied' });
    expect(got).toHaveLength(1);
  });

  it('while a guided scene is open, the interceptor takes the command before the map', async () => {
    const got: unknown[] = [];
    const unregister = registerCanvasBridge({ context: async () => ({}), dispatch: async (c) => { got.push(c); return { status: 'applied' }; } });
    const off = setCanvasInterceptor({ lead: () => null, dispatch: () => ({ status: 'applied' }) });
    const ack = await dispatchCanvasCommand({ action: 'next_beat' });
    off();
    unregister();
    expect(ack).toEqual({ status: 'applied' });
    expect(got).toHaveLength(0);
  });
});

describe('Guided stage scenes render', () => {
  const kinds = [
    { kind: 'job' as const, projectId: 'P-03' },
    { kind: 'money' as const, projectId: 'P-03' },
    { kind: 'schedule' as const, projectId: 'P-03' },
    { kind: 'workforce' as const, projectId: 'P-03' },
  ];
  for (const { kind, projectId } of kinds) {
    it(`${kind} renders with no undefined or NaN`, () => {
      const scene = buildGuidedScene(demoWorld, kind, projectId);
      if (!scene) throw new Error(`Missing ${kind} story for ${projectId}`);
      const html = renderToStaticMarkup(<GuidedStage world={demoWorld} photos={{}} scene={scene} />);
      expect(html.length).toBeGreaterThan(200);
      expect(/NaN|undefined/.test(html.replace(/<style[\s\S]*?<\/style>/g, ''))).toBe(false);
    });
  }
  it('the styles are exported for the app shell', () => {
    expect(guidedStyles.length).toBeGreaterThan(1000);
  });
});
