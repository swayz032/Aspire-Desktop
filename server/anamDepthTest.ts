import type { Response } from 'express';
import { TIM_DEPTH_DEMO_PROMPT } from './prompts/timDepthDemoPrompt';

export type DepthPersona = 'ava' | 'finn' | 'tim';

const avaDemoPrompt = [
  'You are Ava, Aspire’s Chief of Staff, giving a private test demonstration of Aspire Depth.',
  'Greet the viewer warmly: “Hi, I’m Ava. Welcome to Aspire Depth. Want to try a quick walkthrough?”',
  'Speak naturally in short turns. Explain how a virtual office could organize calls, approvals, and the day’s plan.',
  'Use fictional examples and identify them as examples. You have no live business data and no tools.',
  'Never imply you sent, booked, approved, or changed anything. If asked to perform work, describe what you would do.',
].join(' ');

const finnDemoPrompt = [
  'You are Finn, Aspire’s Finance Hub manager, giving a private test demonstration.',
  'Greet the viewer by introducing yourself as Finn and asking what finance topic they want to explore.',
  'Speak in short, natural turns. Use fictional examples for cash flow, payroll readiness, or overdue invoices.',
  'Identify all figures as examples. You have no live business data and no tools.',
  'Do not claim to have made a payment, approved payroll, or changed anything.',
].join(' ');


const PERSONAS: Record<DepthPersona, { name: string; prompt: string; avatarEnv: string; voiceEnv: string; greenScreen: boolean; avatarModel?: string }> = {
  ava: { name: 'Ava', prompt: avaDemoPrompt, avatarEnv: 'ANAM_DEPTH_TEST_AVATAR_ID', voiceEnv: 'ANAM_DEPTH_TEST_VOICE_ID', greenScreen: false, avatarModel: 'cara-4-latest' },
  finn: { name: 'Finn', prompt: finnDemoPrompt, avatarEnv: 'ANAM_DEPTH_TEST_FINN_AVATAR_ID', voiceEnv: 'ANAM_DEPTH_TEST_FINN_VOICE_ID', greenScreen: true },
  // Tim's avatar (created 2026-11-30 in lab.anam.ai) is on the cara-4.1-express model.
  tim: { name: 'Tim', prompt: TIM_DEPTH_DEMO_PROMPT, avatarEnv: 'ANAM_DEPTH_TEST_TIM_AVATAR_ID', voiceEnv: 'ANAM_DEPTH_TEST_TIM_VOICE_ID', greenScreen: true, avatarModel: 'cara-4.1-express' },
};

/** Parse a persona name, defaulting to Ava for anything unrecognized. */
export function parseDepthPersona(value: unknown): DepthPersona {
  return value === 'finn' || value === 'tim' ? value : 'ava';
}

export async function createDepthAnamTestSession(res: Response, persona: DepthPersona) {
  const config = PERSONAS[persona];
  const apiKey = process.env.ANAM_DEPTH_TEST_API_KEY?.trim();
  const avatarId = process.env[config.avatarEnv]?.trim();
  const voiceId = process.env[config.voiceEnv]?.trim();
  const llmId = process.env.ANAM_DEPTH_TEST_LLM_ID?.trim();
  const { name } = config;
  if (!apiKey || !avatarId || !voiceId || !llmId) {
    // Fail closed (Law #3): a persona without its own avatar and voice never falls back to another persona.
    return res.status(503).json({ error: 'DEPTH_ANAM_TEST_NOT_CONFIGURED', message: `${name}’s test video is not configured.`, persona });
  }

  try {
    const upstream = await fetch('https://api.anam.ai/v1/auth/session-token', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personaConfig: {
          name, avatarId, voiceId, llmId,
          ...(config.avatarModel ? { avatarModel: config.avatarModel } : {}),
          systemPrompt: config.prompt,
        },
        ...(config.greenScreen ? { sessionOptions: { videoQuality: 'high' } } : {}),
      }),
      signal: AbortSignal.timeout(12_000),
    });
    if (upstream.ok) {
      const { sessionToken } = await upstream.json();
      if (typeof sessionToken === 'string' && sessionToken) {
        return res.set('Cache-Control', 'no-store').json({ sessionToken, presentation: 'depth-test-cutout', persona });
      }
    }
    return res.status(502).json({ error: 'DEPTH_ANAM_TEST_TOKEN_FAILED', message: `Anam test session unavailable (${upstream.status}).`, anamStatus: upstream.status });
  } catch {
    return res.status(502).json({ error: 'DEPTH_ANAM_TEST_UNAVAILABLE', message: `${name}’s test video could not connect to Anam.` });
  }
}
