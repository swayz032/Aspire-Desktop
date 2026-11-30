import { act, renderHook } from '@testing-library/react-native';
import { useElevenLabsAgent } from '../useElevenLabsAgent';

const mockStart = jest.fn();
const mockEnd = jest.fn();
const mockContext = jest.fn();
const mockSendMessage = jest.fn();
const mockMute = jest.fn();
let mockConversation: object | null;
let mockStatus: 'connected' | 'disconnected';
let mockCallbacks: {
  onConnect: (event: { conversationId: string }) => void;
  onMessage: (event: { role: string; message: string }) => void;
};

jest.mock('@elevenlabs/react', () => ({
  useRawConversation: () => mockConversation,
  // The SDK returns a fresh aggregate object on every render.
  useConversation: (callbacks: typeof mockCallbacks) => {
    mockCallbacks = callbacks;
    return {
      startSession: mockStart,
      endSession: mockEnd,
      sendContextualUpdate: mockContext,
      sendUserMessage: mockSendMessage,
      setMuted: mockMute,
      status: mockStatus,
      mode: 'listening',
    };
  },
}));
jest.mock('@/lib/devLog', () => ({ devLog: jest.fn(), devWarn: jest.fn(), devError: jest.fn() }));
jest.mock('@/lib/sentry', () => ({ Sentry: { addBreadcrumb: jest.fn(), captureException: jest.fn() } }));
jest.mock('@/lib/providerErrorReporter', () => ({ reportProviderError: jest.fn() }));
jest.mock('@/lib/elevenlabs-agents', () => ({ getTimeOfDay: () => 'morning' }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const originalFetch = global.fetch;

beforeEach(() => {
  jest.clearAllMocks();
  mockConversation = null;
  mockStatus = 'disconnected';
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ signed_url: 'wss://example.invalid' }),
  });
});

afterEach(() => {
  global.fetch = originalFetch;
});

it('keeps the selected microphone session open through voice status changes and transcripts', async () => {
  const onTranscript = jest.fn();
  const { result, rerender, unmount } = renderHook(() => useElevenLabsAgent({ agent: 'finn', onTranscript }));

  await act(async () => { await result.current.startSession(); });
  expect(mockStart).toHaveBeenCalledTimes(1);
  expect(mockEnd).not.toHaveBeenCalled();

  mockStatus = 'connected';
  mockConversation = {};
  act(() => { mockCallbacks.onConnect({ conversationId: 'test-voice' }); });
  rerender({});
  act(() => { mockCallbacks.onMessage({ role: 'user', message: 'What is due Friday?' }); });

  expect(result.current.status).toBe('listening');
  expect(result.current.isSessionActive).toBe(true);
  expect(onTranscript).toHaveBeenCalledWith('What is due Friday?');
  expect(mockEnd).not.toHaveBeenCalled();
  unmount();
  expect(mockEnd).toHaveBeenCalledTimes(1);
});

it('does not send microphone context before a conversation is available', async () => {
  const { result, rerender } = renderHook(() => useElevenLabsAgent({ agent: 'finn' }));
  await act(async () => { await result.current.startSession(); });
  act(() => { result.current.sendContextualUpdate('Finance briefing'); });
  act(() => { result.current.sendTextMessage('Walk me through the figures'); });
  expect(mockContext).not.toHaveBeenCalled();
  expect(mockSendMessage).not.toHaveBeenCalled();

  mockStatus = 'connected';
  mockConversation = {};
  act(() => { mockCallbacks.onConnect({ conversationId: 'test-voice' }); });
  rerender({});
  expect(mockContext).toHaveBeenCalledWith('Finance briefing');
  expect(mockContext).toHaveBeenCalledTimes(1);
  expect(mockSendMessage).toHaveBeenCalledWith('Walk me through the figures');
  expect(mockContext.mock.invocationCallOrder[0]).toBeLessThan(mockSendMessage.mock.invocationCallOrder[0]);
});

it('keeps a closed session from opening when its signed URL arrives late', async () => {
  let resolveResponse: (value: Response) => void = () => {};
  global.fetch = jest.fn(() => new Promise<Response>(resolve => { resolveResponse = resolve; })) as typeof fetch;
  const { result, unmount } = renderHook(() => useElevenLabsAgent({ agent: 'finn' }));
  let start: Promise<void> = Promise.resolve();
  act(() => { start = result.current.startSession(); });
  unmount();
  await act(async () => {
    resolveResponse({ ok: true, json: async () => ({ signed_url: 'wss://example.invalid' }) } as Response);
    await start;
  });
  expect(mockStart).not.toHaveBeenCalled();
});

it('reserves the provider before a session reaches the SDK', async () => {
  const { result: finn } = renderHook(() => useElevenLabsAgent({ agent: 'finn' }));
  const { result: ava } = renderHook(() => useElevenLabsAgent({ agent: 'ava' }));

  await act(async () => {
    const first = finn.current.startSession();
    await expect(ava.current.startSession()).rejects.toThrow('Another voice session');
    await first;
  });
  expect(global.fetch).toHaveBeenCalledTimes(1);
  expect(mockStart).toHaveBeenCalledTimes(1);
});
