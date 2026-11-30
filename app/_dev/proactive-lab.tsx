import React, { useMemo, useState } from 'react';
import { Redirect, Stack, usePathname } from 'expo-router';
import { useSupabase, useTenant } from '@/providers';
import { useVoice } from '@/hooks/useVoice';
import { isProactiveLabHost } from '@/components/proactive/ProactiveProvider';
import { ReviewPresentation, ReviewWorkspaceStatus, financeVoiceContext } from '@/components/proactive/ReviewPresentation';
import { reviewTab, useReviewWorkflow } from '@/components/proactive/useReviewWorkflow';
import { analyzeFinnFinancePreview, createFinnFinancePreview } from '@/lib/proactive/financeAnalysis';
import { reviewDurations, reviewSettings, type ReviewEnvironment } from '@/lib/proactive/review';

const labStyles = `
.proactive-lab{height:100dvh;overflow:auto;background:#0b0d11;color:#eef4fb;font:15px/1.5 system-ui;padding:clamp(16px,5vw,60px);box-sizing:border-box}
.proactive-lab main{max-width:980px;margin:auto}
.proactive-lab h1{font-size:clamp(28px,5vw,42px);letter-spacing:-.035em;line-height:1.1;margin:12px 0}
.proactive-lab h2{font-size:19px;margin:0 0 12px}
.proactive-lab p,.proactive-lab small{color:#b4c2d1}
.proactive-lab a{color:#9ac5ff}
.proactive-lab section{margin-top:18px;padding:16px 20px;border:1px solid #ffffff24;border-radius:12px;background:#141a22}
.proactive-lab .lab-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:12px}
.proactive-lab label{display:flex;flex-direction:column;gap:5px}
.proactive-lab label:has(input[type=checkbox]){flex-direction:row;align-items:center}
.proactive-lab select,.proactive-lab input[type=number]{padding:8px;border:1px solid #516275;border-radius:6px;background:#0f141c;color:inherit;font:inherit}
.proactive-lab .lab-actions{display:flex;flex-wrap:wrap;gap:8px}
.proactive-lab button{padding:8px 12px;border:1px solid #536e90;border-radius:8px;color:#edf5ff;background:#1b304b;font:inherit;cursor:pointer}
.proactive-lab button:focus-visible,.proactive-lab a:focus-visible{outline:2px solid #94c3ff;outline-offset:2px}
.proactive-lab ol{padding-left:21px}
.proactive-lab li+li{margin-top:5px}
`;

export default function ProactiveLabRoute() {
  const { session, isLoading, suiteId } = useSupabase();
  if (!isProactiveLabHost()) return <Redirect href="/" />;
  if (isLoading) return null;
  if (!session || !suiteId) return <Redirect href="/" />;
  return <><Stack.Screen options={{ headerShown: false }}/><ProactiveLab key={`${suiteId}:${session.user.id}`} scope={`${suiteId}:${session.user.id}`} /></>;
}

const scenarios = [
  ['normal', 'Finance sample and Finn’s first briefing'],
  ['leave', 'Owner is outside Finance Hub'],
  ['busy', 'Owner is already on a call'],
  ['offline', 'Owner is offline'],
  ['quiet', 'Quiet hours'],
  ['duplicate', 'Duplicate workspace-ready event'],
  ['unauthorized', 'Unauthorized specialist'],
] as const;
type Scenario = typeof scenarios[number][0];

function ProactiveLab({ scope }: { scope: string }) {
  const { session, suiteId } = useSupabase();
  const { tenant } = useTenant();
  const pathname = usePathname();
  const [agent, setAgent] = useState('finn');
  const [scenario, setScenario] = useState<Scenario>('normal');
  const [duration, setDuration] = useState(reviewSettings.duration);
  const [ringtone, setRingtone] = useState(true);
  const [automatic, setAutomatic] = useState(true);
  const [liveVoice, setLiveVoice] = useState(false);
  const [workspace, setWorkspace] = useState<ReviewEnvironment['workspace']>('finance');
  const [available, setAvailable] = useState(true);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [paused, setPaused] = useState(false);
  const [briefingOpen, setBriefingOpen] = useState(false);
  const [result, setResult] = useState('');
  const [voiceProblem, setVoiceProblem] = useState(false);
  const timezone = tenant?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const settings = useMemo(() => ({
    ...reviewSettings, duration, ringtone, automatic, timezone,
    quietStart: 0, quietEnd: quiet ? 24 : 0,
  }), [duration, ringtone, automatic, quiet, timezone]);
  const labIsOpen = pathname === '/_dev/proactive-lab';
  const owner = { workspace: labIsOpen ? workspace : 'other' as const, available: available && !offline, busy, tab: reviewTab };
  const { state, start, respond, reset } = useReviewWorkflow(`aspire.proactive.lab.v1:${scope}`, owner, settings, paused);
  const voice = useVoice({
    agent: 'finn', suiteId: suiteId ?? undefined, accessToken: session?.access_token,
    screenContext: state?.task.status === 'ready' ? financeVoiceContext(state.task.briefing) : undefined,
    onError: () => setVoiceProblem(true),
  });
  const openBriefing = () => { void respond('view'); setBriefingOpen(true); };

  function run(replay: boolean, immediate = false) {
    const preview = createFinnFinancePreview();
    const agentId = scenario === 'unauthorized' ? 'nora' : agent;
    const event = { id: preview.id, agent: agentId, workspace: 'finance' as const, briefing: analyzeFinnFinancePreview(preview) };
    const nextWorkspace = scenario === 'leave' ? 'home' : workspace;
    const nextOffline = scenario === 'offline' || offline;
    const nextBusy = scenario === 'busy' || busy;
    const nextQuiet = scenario === 'quiet' || quiet;
    setWorkspace(nextWorkspace);
    setOffline(nextOffline);
    setBusy(nextBusy);
    setQuiet(nextQuiet);
    setBriefingOpen(false);
    setResult(agentId === 'finn' ? 'Workspace-ready event delivered.' : 'Caller rejected by the Phase 1 policy.');
    void start(event, replay, {
      owner: { ...owner, workspace: nextWorkspace, available: available && !nextOffline, busy: nextBusy },
      settings: { ...settings, duration: immediate ? 0 : duration, quietEnd: nextQuiet ? 24 : 0 },
    });
    if (scenario === 'duplicate') void start(event);
  }

  return <div className="proactive-lab">
    <style>{labStyles}</style>
    <main>
      <a href="/finance-hub?workspacePreview=1">Back to Finance Hub</a>
      <h1>Aspire Proactive Agent Lab</h1>
      <p>Phase 1 · Isolated sample data with mock voice by default.</p>
      <section aria-label="Simulation setup">
        <h2>Simulation setup</h2>
        <div className="lab-fields">
          <label>Agent<select value={agent} onChange={event => setAgent(event.target.value)}>
            <option value="finn">Finn</option><option value="nora">Nora · caller authorization test</option>
          </select></label>
          <label>Test scenario<select value={scenario} onChange={event => setScenario(event.target.value as Scenario)}>
            {scenarios.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select></label>
          <label>Analysis duration<select value={duration} onChange={event => setDuration(Number(event.target.value) as typeof duration)}>
            {reviewDurations.map(seconds => <option key={seconds} value={seconds}>{seconds === 0 ? 'Instant' : `${seconds} seconds`}</option>)}
          </select></label>
          <label>Workspace<select value={workspace} onChange={event => setWorkspace(event.target.value as ReviewEnvironment['workspace'])}>
            <option value="finance">Finance Hub</option><option value="home">Homepage</option><option value="other">Other workspace</option>
          </select></label>
          <label><input type="checkbox" checked={automatic} onChange={event => setAutomatic(event.target.checked)}/> Automatic calls</label>
          <label><input type="checkbox" checked={ringtone} onChange={event => setRingtone(event.target.checked)}/> Ringtone</label>
          <label><input type="checkbox" checked={liveVoice} onChange={event => { setLiveVoice(event.target.checked); if (!event.target.checked) voice.endSession(); }}/> Enable live Finn voice</label>
          <label><input type="checkbox" checked={available} onChange={event => setAvailable(event.target.checked)}/> Owner available</label>
          <label><input type="checkbox" checked={offline} onChange={event => setOffline(event.target.checked)}/> Owner offline</label>
          <label><input type="checkbox" checked={busy} onChange={event => setBusy(event.target.checked)}/> Active call or meeting</label>
          <label><input type="checkbox" checked={quiet} onChange={event => setQuiet(event.target.checked)}/> Quiet hours active</label>
        </div>
      </section>
      <section aria-label="Simulation controls">
        <h2>Run the workflow</h2>
        <div className="lab-actions">
          <button type="button" onClick={() => run(false)}>Run Test</button>
          <button type="button" onClick={() => run(true)}>Replay Onboarding</button>
          <button type="button" onClick={() => run(true, true)}>Trigger Incoming Call</button>
          <button type="button" onClick={() => setPaused(value => !value)}>{paused ? 'Resume Simulation' : 'Pause Simulation'}</button>
          <button type="button" onClick={() => { void reset(); voice.endSession(); setBriefingOpen(false); setResult('Lab state cleared.'); }}>Reset Simulation</button>
        </div>
        {state && <ReviewWorkspaceStatus state={state} onOpen={openBriefing}/>}
        {result && <p role="status">{result}</p>}
        {voiceProblem && <p role="status">Finn voice couldn’t connect. The written briefing is available.</p>}
      </section>
      <section aria-label="Execution logs">
        <h2>Execution logs</h2>
        {state ? <>
          <p>Analysis <strong>{state.task.status}</strong> · Communication <strong>{state.call.status}</strong></p>
          <ol>{state.log.map((entry, index) => <li key={index}><time>{new Date(entry.at).toLocaleTimeString()}</time> · {entry.message}</li>)}</ol>
        </> : <p>Run a test to see the workflow events.</p>}
      </section>
    </main>
    <ReviewPresentation state={state} canRing={labIsOpen && workspace === 'finance' && !paused && owner.available && !busy}
      ringingAudio={ringtone} open={briefingOpen}
      onClose={() => { setBriefingOpen(false); void respond('complete'); }}
      onAction={action => void respond(action)}
      onFinding={finding => { setBriefingOpen(false); setResult(`Finance destination ${finding.route}${finding.storyId ? ` · ${finding.storyId}` : ''}`); }}
      onVoice={liveVoice ? () => { if (voice.isActive) voice.endSession(); else { setVoiceProblem(false); void voice.startSession(); } } : undefined}
      onEndVoice={() => voice.endSession()} onMute={muted => voice.setMuted(muted)}
      voiceActive={voice.isActive} voiceStatus={voice.status}
      voiceError={voiceProblem ? 'Finn voice couldn’t connect.' : null} acceptVoice={liveVoice}/>
  </div>;
}
