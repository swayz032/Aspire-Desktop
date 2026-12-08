/**
 * @jest-environment jsdom
 */
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { dispatchCanvasCommand, leadCanvasScene, readCanvasContext } from '@/lib/magicCanvas/canvasBridge';
import { BusinessCanvas } from '../BusinessCanvas.web';
import type { WorldState } from '../businessWorld';
import { demoWorld } from './_fixtures/screenCopy';

let mockWorld: WorldState;
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('@/hooks/useTestTimVoice.web', () => ({ useTestTimVoice: () => ({ state: 'listening' }) }));
jest.mock('@/components/service-hub/overview/ServiceOverview.web', () => ({ TimRail: () => null }));
jest.mock('@/lib/authenticatedFetch', () => ({ useAuthFetch: () => ({}) }));
jest.mock('../businessWorld', () => ({
  ...jest.requireActual('../businessWorld'),
  useBusinessWorld: () => mockWorld,
  useProjectPhotos: () => ({}),
}));
jest.mock('../JobsMap.web', () => ({
  JobsMap: function MockJobsMap() {
    const { useEffect } = require('react') as typeof React;
    const { registerCanvasBridge } = jest.requireActual('@/lib/magicCanvas/canvasBridge');
    useEffect(() => registerCanvasBridge({
      context: async () => ({ status: 'ok', view: 'offline_schematic' }),
      dispatch: async () => ({ status: 'applied' }),
      lead: async () => ({ status: 'applied' }),
    }), []);
    return <div data-qa="map" />;
  },
}));
jest.mock('@number-flow/react', () => ({
  __esModule: true,
  default: ({ value }: { value: number }) => require('react').createElement('span', null, String(value)),
}));

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({ matches: query.includes('prefers-reduced-motion'), addEventListener() {}, removeEventListener() {} }),
  });
  mockWorld = { status: 'ready', world: demoWorld };
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.useRealTimers();
});

async function renderBusiness() {
  await act(async () => root.render(<BusinessCanvas />));
}

async function runCommand<T>(command: () => Promise<T>): Promise<T> {
  let result!: Promise<T>;
  await act(async () => { result = command(); });
  return result;
}

it("keeps the map through Tim's opening lead; a guided scene opens only when he asks for one, and cancel restores the map", async () => {
  await renderBusiness();
  expect(await runCommand(() => leadCanvasScene({ intent: 'open', projectId: 'P-03' }))).toMatchObject({ status: 'applied' });
  expect(container.querySelector('[data-qa="map"]')).toBeTruthy();
  expect(await readCanvasContext()).toEqual({ status: 'ok', view: 'offline_schematic' });
  expect(await runCommand(() => dispatchCanvasCommand({ action: 'set_lens', lens: 'schedule' }))).toMatchObject({ status: 'applied' });
  expect(container.querySelector('.srs[data-settled="true"] .scn [data-qa="schedule"]')).toBeTruthy();
  expect(await readCanvasContext()).toMatchObject({ status: 'ok', view: 'guided_scene', subjectId: 'P-03', scene: { kind: 'schedule', beatIndex: 0 } });
  expect(await runCommand(() => dispatchCanvasCommand({ action: 'next_beat' }))).toMatchObject({ status: 'applied' });
  expect(await readCanvasContext()).toMatchObject({ scene: { kind: 'schedule', beatIndex: 1 } });
  expect(await runCommand(() => dispatchCanvasCommand({ action: 'cancel' }))).toMatchObject({ status: 'applied' });
  expect(await readCanvasContext()).toEqual({ status: 'ok', view: 'offline_schematic' });
});

it('refuses a guided scene for a project that is not in the world, and keeps the map', async () => {
  await renderBusiness();
  expect(await runCommand(() => leadCanvasScene({ intent: 'open', projectId: 'P-99' }))).toMatchObject({ status: 'applied' });
  expect(await runCommand(() => dispatchCanvasCommand({ action: 'set_lens', lens: 'schedule' }))).toEqual({ status: 'rejected', code: 'UNKNOWN_TARGET' });
  expect(container.querySelector('[data-qa="map"]')).toBeTruthy();
});

it('cancels a scene opening that is superseded before the renderer mounts', async () => {
  await renderBusiness();
  await runCommand(() => leadCanvasScene({ intent: 'open', projectId: 'P-03' }));
  let first!: ReturnType<typeof dispatchCanvasCommand>;
  let second!: ReturnType<typeof dispatchCanvasCommand>;
  let context!: ReturnType<typeof readCanvasContext>;
  await act(async () => {
    first = dispatchCanvasCommand({ action: 'set_lens', lens: 'schedule' });
    context = readCanvasContext();
    second = dispatchCanvasCommand({ action: 'set_lens', lens: 'workforce' });
  });
  expect(await first).toMatchObject({ status: 'cancelled' });
  expect(await second).toMatchObject({ status: 'applied' });
  expect(container.querySelector('[data-qa="workforce"]')).toBeTruthy();
  expect(await context).toMatchObject({ view: 'guided_scene', scene: { kind: 'workforce', beatIndex: 0 } });
});

it('advances the workforce demo follow-up to its confirmation boundary after approval', async () => {
  jest.useFakeTimers();
  await renderBusiness();
  await runCommand(() => leadCanvasScene({ intent: 'open', projectId: 'P-03' }));
  await runCommand(() => dispatchCanvasCommand({ action: 'set_lens', lens: 'workforce' }));
  let scene = container.querySelector('[data-qa="workforce"]');
  for (let index = 0; index < 12 && scene?.getAttribute('data-beat') !== 'decide'; index++) {
    await runCommand(() => dispatchCanvasCommand({ action: 'next_beat' }));
    scene = container.querySelector('[data-qa="workforce"]');
  }
  expect(scene?.getAttribute('data-beat')).toBe('decide');
  const approve = scene?.querySelector<HTMLButtonElement>('button[data-variant="primary"]');
  expect(approve).toBeTruthy();
  await act(async () => { approve?.click(); });
  expect(scene?.textContent).not.toMatch(/Waiting for .*'s lead to confirm\./);
  for (let index = 0; index < 7; index++) {
    await act(async () => { jest.advanceTimersByTime(1800); });
  }
  expect(scene?.textContent).toMatch(/Waiting for .*'s lead to confirm\./);
});
