import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const origin = 'http://localhost:5000';
const payday = '2026-11-25T21:00:00.000Z';
const user = '708a7b59-2de0-415d-816d-73f4c1c98a35';
const suite = '0ed4387b-566b-41e3-9fd3-b389cac6222e';
const email = 'owner@example.test';
const mockVoice = 'wss://aspire-test.elevenlabs.io/mock-finn-voice';
const expiry = Math.floor(new Date(payday).valueOf() / 1000) + 86_400;
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const token = [encode({ alg: 'HS256' }), encode({ sub: user, exp: expiry, role: 'authenticated' }), 'test-signature'].join('.');
const fixtureSession = {
  access_token: token, refresh_token: 'fixture-only', token_type: 'bearer', expires_at: expiry, expires_in: 86_400,
  user: { id: user, email, app_metadata: {}, user_metadata: { suite_id: suite }, aud: 'authenticated' },
};
const store = `aspire.proactive.finance.v1:${suite}:${user}`;
const labStore = `aspire.proactive.lab.v1:${suite}:${user}`;
const testStore = `aspire.proactive.finance-call-test.v1:${suite}:${user}`;

const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const paid = [];
  const acceptedAgents = [];
  let microphonePackets = 0;
  let voiceSocketClosed = false;
  await context.grantPermissions(['microphone'], { origin });
  await context.routeWebSocket(url => `${url.origin}${url.pathname}` === mockVoice, socket => {
    socket.onClose(() => { voiceSocketClosed = true; });
    socket.onMessage(raw => {
      const packet = JSON.parse(raw.toString());
      if (packet.type === 'conversation_initiation_client_data') {
        socket.send(JSON.stringify({ type: 'conversation_initiation_metadata', conversation_initiation_metadata_event: {
          conversation_id: 'finn-local-test', agent_output_audio_format: 'pcm_16000', user_input_audio_format: 'pcm_16000',
        } }));
      }
      if (packet.user_audio_chunk && /[^A=]/.test(packet.user_audio_chunk)) microphonePackets += 1;
    });
  });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return route.abort();
    if (url.origin === origin && url.pathname === '/api/elevenlabs/agent-session') {
      acceptedAgents.push(route.request().postDataJSON().agent);
      return route.fulfill({ json: { signed_url: mockVoice } });
    }
    if (/elevenlabs|twilio|vapi|openai/i.test(url.hostname + url.pathname)) paid.push(url.pathname);
    const cors = {
      'access-control-allow-origin': origin,
      'access-control-allow-headers': route.request().headers()['access-control-request-headers'] ?? '*',
      'access-control-allow-methods': 'GET, OPTIONS',
    };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (url.pathname === '/rest/v1/suite_profiles') return route.fulfill({
      json: { suite_id: suite, owner_email: email, owner_name: 'Test Owner', business_name: 'Fixture Construction', role: 'Founder', timezone: 'UTC' },
      headers: cors,
    });
    if (url.pathname === '/auth/v1/user') return route.fulfill({ json: fixtureSession.user, headers: cors });
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/api/finance/snapshot') return route.fulfill({ json: { connected: false } });
    if (url.pathname.startsWith('/api/')) return route.fulfill({ json: {} });
    if (url.pathname.startsWith('/v1/')) return route.fulfill({ json: {} });
    return route.continue();
  });
  await context.addInitScript(({ fixture }) => localStorage.setItem('aspire-desktop-auth', JSON.stringify(fixture)), { fixture: fixtureSession });
  await context.addInitScript(() => {
    const BrowserAudio = window.Audio;
    window.Audio = function (src) {
      const audio = new BrowserAudio(src);
      if (src?.includes('proactive-call-chime.mp3')) window.testFinnChime = audio;
      return audio;
    };
    window.Audio.prototype = BrowserAudio.prototype;
    window.requestedSpecificInput = false;
    navigator.mediaDevices.getUserMedia = async ({ audio }) => {
      if (audio?.deviceId) window.requestedSpecificInput = true;
      const context = new AudioContext();
      const output = context.createMediaStreamDestination();
      const signal = context.createOscillator();
      signal.frequency.value = 384;
      signal.connect(output);
      signal.start();
      await context.resume();
      const track = output.stream.getAudioTracks()[0];
      const stopTrack = track.stop.bind(track);
      track.stop = () => { signal.stop(); void context.close(); stopTrack(); };
      return output.stream;
    };
  });
  const page = await context.newPage();
  const voiceDiagnostics = [];
  page.on('console', message => {
    if (message.type() === 'error' && /finn|elevenlabs|worklet|microphone/i.test(message.text()) && !message.text().includes('/realtime/v1/')) {
      voiceDiagnostics.push(message.text().replace(/([?&](?:token|apikey)=)[^&'\s]+/gi, '$1[redacted]'));
    }
  });
  page.on('pageerror', error => voiceDiagnostics.push(error.message));
  await page.clock.install({ time: new Date(payday) });
  const call = page.getByRole('dialog', { name: 'Finn', exact: true });
  const briefing = page.getByRole('dialog', { name: /first finance briefing/i });
  const waitState = (key, status) => page.waitForFunction(([key, status]) =>
    JSON.parse(localStorage.getItem(key) ?? 'null')?.call.status === status, [key, status]);

  await page.goto(origin);
  const island = page.getByTestId('aspire-island-trigger');
  await island.waitFor();
  const resting = await island.boundingBox();
  await island.click();
  await page.getByRole('button', { name: 'Preview Phone call', exact: true }).click();
  const incoming = await island.boundingBox();
  assert.deepEqual(incoming, resting, 'Homepage Island geometry stays fixed');

  await page.goto(origin + '/finance-hub');
  await page.getByRole('heading', { name: 'Finn Workspace' }).waitFor();
  assert.equal(await island.count(), 0);
  assert.equal(await page.evaluate(key => localStorage.getItem(key), store), null);
  await page.getByRole('button', { name: 'Preview example tasks' }).click();
  await page.getByText('Finn is reviewing your finances').waitFor();
  await waitState(store, 'queued');
  await page.clock.fastForward(30_100);
  await call.waitFor();
  assert.deepEqual(await call.getByRole('button').allTextContents(), ['Decline', 'Accept']);
  const phone = call.locator('.ap-call-phone');
  const phoneBox = await phone.boundingBox();
  assert.ok(phoneBox && phoneBox.width >= 340 && Math.abs(phoneBox.x + phoneBox.width / 2 - 720) <= 2);
  assert.equal(await call.evaluate(element => element.matches(':modal')), true);
  assert.match(await call.evaluate(element => getComputedStyle(element, '::backdrop').backdropFilter), /blur\(22px\)/);
  assert.match(await phone.locator('.ap-call-portrait').evaluate(element => getComputedStyle(element).filter), /blur\(8px\)/);
  await mkdir('output/proactive-verification', { recursive: true });
  await page.screenshot({ path: 'output/proactive-verification/finn-incoming-call.png' });
  await call.getByRole('button', { name: 'Decline' }).click();
  await waitState(store, 'declined');
  await page.reload();
  const finnWorkspace = page.getByRole('region', { name: 'Finn Workspace', exact: true });
  await finnWorkspace.waitFor();
  assert.equal(await finnWorkspace.getByText('Finn’s finance briefing is ready', { exact: true }).count(), 0);
  assert.equal(await finnWorkspace.getByRole('button', { name: 'View briefing', exact: true }).count(), 0);
  const testCall = page.getByRole('button', { name: 'Test incoming call', exact: true });
  const contextMenu = page.getByText('Financial context', { exact: true });
  assert.equal(await testCall.isVisible(), false);
  assert.equal(await page.locator('.finance-top-navigation').getByText(/Test incoming call|Test Proactiveness/).count(), 0);
  await contextMenu.click();
  const ringtone = page.waitForResponse(response => response.url().endsWith('/audio/proactive-call-chime.mp3?v=3') && response.ok());
  await testCall.click();
  await call.waitFor();
  await ringtone;
  await page.waitForFunction(() => window.testFinnChime?.currentTime > 0);
  await call.getByRole('button', { name: 'Accept', exact: true }).click();
  assert.equal(await page.evaluate(() => window.testFinnChime.paused), true);
  assert.equal(await briefing.count(), 0);
  await call.getByText('Finn is listening', { exact: true }).waitFor({ timeout: 10_000 }).catch(async error => {
    console.error('Voice verification', { acceptedAgents, voiceDiagnostics, status: await call.getByRole('status').innerText() });
    throw error;
  });
  assert.deepEqual(acceptedAgents, ['finn']);
  for (let attempt = 0; attempt < 40 && microphonePackets === 0; attempt += 1) await new Promise(resolve => setTimeout(resolve, 50));
  assert.ok(microphonePackets > 0, 'Finn received microphone audio after accepting the call');
  assert.equal(await call.getByRole('combobox').count(), 0);
  assert.equal(await page.evaluate(() => window.requestedSpecificInput), false);
  await page.waitForFunction(() => document.querySelector('meter[aria-label="Microphone input level"]')?.value > 0);
  await call.getByRole('button', { name: 'Mute microphone', exact: true }).click();
  await call.getByRole('button', { name: 'Unmute microphone', exact: true }).click();
  await page.screenshot({ path: 'output/proactive-verification/finn-active-call.png' });
  await call.getByRole('button', { name: 'End Call', exact: true }).click();
  await call.waitFor({ state: 'hidden' });
  await waitState(testStore, 'completed');
  for (let attempt = 0; attempt < 40 && !voiceSocketClosed; attempt += 1) await new Promise(resolve => setTimeout(resolve, 50));
  assert.equal(voiceSocketClosed, true);
  await page.setViewportSize({ width: 390, height: 844 });
  await contextMenu.click();
  await testCall.click();
  await call.waitFor();
  const mobilePhone = await phone.boundingBox();
  assert.ok(mobilePhone && mobilePhone.height <= 844 && Math.abs(mobilePhone.x + mobilePhone.width / 2 - 195) <= 2);
  await call.getByRole('button', { name: 'Decline', exact: true }).click();
  await waitState(testStore, 'declined');
  await waitState(store, 'declined');

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/_dev/proactive-lab');
  await page.getByRole('heading', { name: 'Aspire Proactive Agent Lab' }).waitFor();
  await page.getByLabel('Ringtone', { exact: true }).uncheck();
  await page.getByLabel('Analysis duration').selectOption('0');
  await page.getByRole('button', { name: 'Run Test', exact: true }).click();
  await call.waitFor();
  await call.getByRole('button', { name: 'Accept', exact: true }).click();
  await waitState(labStore, 'accepted');
  await call.getByRole('button', { name: 'End Call', exact: true }).click();
  await waitState(labStore, 'completed');
  await page.getByRole('button', { name: 'View briefing', exact: true }).click();
  await briefing.waitFor();
  await briefing.getByText('Overdue invoices are a collection opportunity').waitFor();
  await briefing.getByRole('button', { name: 'Close briefing' }).click();
  await waitState(labStore, 'completed');
  await page.getByRole('button', { name: 'Trigger Incoming Call' }).click();
  await call.waitFor();
  await page.clock.fastForward(33_000);
  await waitState(labStore, 'missed');
  await page.getByRole('button', { name: 'Reset Simulation' }).click();
  await page.getByLabel('Analysis duration').selectOption('0');
  await page.getByLabel('Test scenario').selectOption('leave');
  await page.getByRole('button', { name: 'Run Test', exact: true }).click();
  await waitState(labStore, 'notified');
  assert.equal(await call.count(), 0);
  await page.getByRole('button', { name: 'Reset Simulation' }).click();
  await page.getByText('Lab state cleared.').waitFor();
  await page.getByLabel('Test scenario').selectOption('unauthorized');
  await page.getByRole('button', { name: 'Run Test', exact: true }).click();
  await page.getByText('Caller rejected by the Phase 1 policy.').waitFor();
  assert.equal(await page.evaluate(key => localStorage.getItem(key), labStore), null);
  await waitState(store, 'declined');

  // The prior suite is a browser-only fixture. Start a clean run to test navigation in the actual app.
  await page.evaluate(key => localStorage.removeItem(key), store);
  await page.goto(origin + '/finance-hub?workspacePreview=1');
  await waitState(store, 'queued');
  await page.goto(origin);
  await island.waitFor();
  await page.clock.fastForward(30_100);
  await waitState(store, 'notified');
  assert.equal(await call.count(), 0);
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  await page.getByText('Finn’s finance briefing is ready', { exact: true }).click();
  await briefing.waitFor();
  assert.equal(paid.length, 0, 'No provider requests in mock calls');
  assert.deepEqual(acceptedAgents, ['finn'], 'Declined and mock lab calls use no voice session');
  console.log('Two-button ringing screen, default microphone and input meter, voice transport, mute, hangup, briefing and mobile layout passed.');
} finally {
  await browser.close();
}
