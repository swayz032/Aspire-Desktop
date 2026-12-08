/**
 * Creative Director Lab — DEV ONLY (Magic Canvas V1.2 "Quality lab" + Visual Direction Kit V1.0). Real components on
 * the real fixture inside the real Service Hub shell.
 *   Manual  — exactly what the owner sees today (founder: manual mode stays the same).
 *   Guided  — the Director's atmosphere pick per scene ("Next seed" shows variety; Approve records founder picks).
 *   Composer — any intent × any job through the Director → mandatory quality gate → one renderer, with the gate's
 *              fixes/rejections and the post-render layout audit shown. "Bento test" proves clutter is simplified.
 * Approvals are stored locally and exported as declarative config only (no code). Hidden unless
 * EXPO_PUBLIC_CREATIVE_LAB=true; never a customer surface.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { gatePlan, type CandidatePlan, type GateResult, type PrimitiveId } from '@/lib/magicCanvas/composition';
import { ATMOSPHERES, GUIDED_APPROVALS_KEY, atmosphereStyle, atmospheresFor, guidedAtmosphere, type AtmosphereId, type AtmosphereScene, type ExploreMode } from './atmosphere';
import { projectFocusStyles } from './projectFocusStyles';
import { canvasControlsStyles } from './canvasControlsStyles';
import { magicStageStyles } from './magicStageStyles';
import { ProjectFocus } from './ProjectFocus.web';
import type { ProjectContext } from './ProjectContexts.web';
import { FloatingRemote } from './FloatingRemote.web';
import { ScheduleLens, WorkforceLens } from './Lenses.web';
import { useBusinessWorld, useProjectPhotos } from './businessWorld';
import { projectInsight } from './projectInsight';
import { financeScene, type FinanceStep } from './financeScene';
import { composeCandidate, composeScene, knownIdsOf, type SceneRequest } from './composition/director';
import { SceneComposer, sceneComposerStyles } from './composition/SceneComposer.web';
import { auditLayout, type LayoutDefect } from './composition/auditLayout';
import { TYPE_ROLES, TYPE_STEPS, roleSize, typeVar, type TypeRole } from './composition/canvasType';
import { TITLE_APPROVALS_KEY, TITLE_EFFECTS, loadApprovedTitleEffects, pickTitleEffect, titleEffectAllowedFor, type TitleEffectChoice, type TitleEffectId } from './composition/titleEffects';
import { hasWebGL2 } from '@/components/ui/titles/liquidTitle';
import { PROGRESS, moneyCopy, scheduleCopy, switchConditions } from './copy';
import { RadialProgress } from '@/components/ui/RadialProgress.web';
import { eligiblePresentations, pickPresentation, type PresentationId } from './presentations/presentationRegistry';
import { presentationStyles } from './presentations/index.web';
import { ENTRANCES, type EntranceId } from './entrances/entranceRegistry';
import { entranceLabStyles } from './entrances/index.web';
import { visualOptions } from './composition/director';
import { recipeFor } from './composition/recipes';
import { SITUATION_LABEL, buildMoneyStory } from './money/story';
import { MONEY_DIRECTIONS, checkMoneyStory, directMoney, questionWords, type DirectionId, type OwnerQuestion } from './money/director';
import { storyVisuals } from './money/visuals';
import { MoneyStage, moneyStageStyles } from './money/MoneyStage.web';
import { MoneyCanvas, moneyCanvasStyles } from './money/canvas/MoneyCanvas.web';
import { labOnlyProjectIds, projectPhotoAssets, withMoneyLabSamples, type CostCategory } from './money/labSamples';
import { applyCanvasCommand, applyDecision, followUp, startSession, timPhase, type DecisionStatus, type MoneySession } from './money/timSync';
import { buildScheduleStory } from './schedule/story';
import { ScheduleCanvas, scheduleCanvasStyles } from './schedule/ScheduleCanvas.web';
import { answerLoan, buildWorkforceStory, loanFollowUp } from './workforce/story';
import { WorkforceCanvas, workforceCanvasStyles, type WorkSession } from './workforce/WorkforceCanvas.web';
import { buildJobProfileStory } from './job/story';
import { JobProfileCanvas, jobProfileCanvasStyles } from './job/JobProfileCanvas.web';
import { SceneRise } from './composition/SceneRise.web';
import type { CanvasCommand } from '@/lib/magicCanvas/canvasBridge';

/** Lab-only understanding of an owner's question (live Tim does this with his own intent model). */
function readQuestion(text: string): { answer: CostCategory } | { chapter: 'problem' | 'option' } | null {
  const t = text.toLowerCase();
  if (/material|supplies|lumber|shingle|membrane|panel/.test(t)) return { answer: 'materials' };
  if (/labor|labour|crew|wage|people|worker/.test(t)) return { answer: 'labor' };
  if (/equipment|lift|rental|dumpster|truck/.test(t)) return { answer: 'equipment' };
  if (/sub ?contract|electric|gutter/.test(t)) return { answer: 'subcontract' };
  if (/switch|supplier|option|other/.test(t)) return { chapter: 'option' };
  if (/late|delay|less|why.*(drop|lower)|wait/.test(t)) return { chapter: 'problem' };
  return null;
}
const SUGGESTED = ['Why did we spend so much on materials?', 'Where is the labor money going?', 'What if I switch suppliers?'];

type LabScene = 'living-project' | 'schedule' | 'workforce' | 'composer' | 'money' | 'text';
const QUESTIONS: OwnerQuestion[] = ['overview', 'where', 'why', 'what-to-do'];
const SCENES: { id: LabScene; label: string }[] = [
  { id: 'living-project', label: 'Job profile' },
  { id: 'schedule', label: 'My Schedule' },
  { id: 'workforce', label: 'My Workforce' },
  { id: 'composer', label: 'Composer' },
  { id: 'money', label: 'Money' },
  { id: 'text', label: 'Text' },
];
type Intent = SceneRequest['intent'];
const INTENTS: { id: Intent; label: string; atmo: AtmosphereScene }[] = [
  { id: 'cost_composition', label: 'Money', atmo: 'financial' },
  { id: 'compare_outcomes', label: 'Compare', atmo: 'decision' },
  { id: 'time_dependency', label: 'Schedule', atmo: 'schedule' },
  { id: 'evidence', label: 'Evidence', atmo: 'evidence' },
  { id: 'workforce_move', label: 'Crew move', atmo: 'workforce' },
  { id: 'project_history', label: 'Before / after', atmo: 'living-project' },
];
const SCENARIOS: { id: FinanceStep; label: string }[] = [
  { id: 'baseline', label: 'Current plan' },
  { id: 'delay', label: 'If the delay stands' },
  { id: 'switch', label: 'If you switch' },
];
const APPROVED_KEY = GUIDED_APPROVALS_KEY;

/** Text-set specimen: each role shown with real product wording / demo figures. */
const SAMPLE: Record<TypeRole, string> = {
  headline: "Your late roofing membrane puts Thursday's work at risk.",
  hero: '$1,800',
  heroUnit: 'to wait',
  figure: '$29,770',
  figureDays: '4.5',
  figureUnit: 'working days left',
  center: '16.7%',
  itemTitle: 'Switch to Gulf Materials',
  lead: switchConditions('Gulf Materials', 'roofing membrane'),
  body: scheduleCopy.delayCost({ crew: 'Crew C', workers: 5, hours: 8, days: 1, rateCents: 4_500, costCents: 180_000 }).text,
  support: moneyCopy.caveat({ step: 'baseline', completed: false, profitCents: 3_000_000, contractCents: 18_000_000, supplier: '', material: null }),
  label: "Today's plan",
};
const STEP_LABEL: Record<string, string> = { base: 'full', narrow: 'narrow', h880: '≤880', h720: '≤720', h620: '≤620', h560: '≤560' };
type Approved = Partial<Record<AtmosphereScene, AtmosphereId[]>>;

function loadApproved(): Approved {
  try { return JSON.parse(window.localStorage.getItem(APPROVED_KEY) ?? '{}'); } catch { return {}; }
}

const labStyles = `
.cdl { position: relative; height: 100%; display: flex; flex-direction: column; gap: 10px; padding: 12px 16px 14px; box-sizing: border-box;
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #e5e5ea; }
.cdl-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; font-size: 12px; }
.cdl-tag { color: #cc5500; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; font-size: 10.5px; }
.cdl-group { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.cdl-k { color: #8e8e93; margin-right: 2px; }
.cdl-chip { border: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.04); color: #d1d1d6; border-radius: 999px; padding: 5px 11px; cursor: pointer; font: inherit; }
.cdl-chip[aria-pressed="true"] { border-color: rgba(204,85,0,.75); background: rgba(204,85,0,.16); color: #fff; }
.cdl-chip:disabled { opacity: .35; cursor: default; }
.cdl-chip:focus-visible, .cdl-act:focus-visible { outline: 2px solid #cc5500; outline-offset: 2px; }
.cdl-chip small { color: #8e8e93; margin-left: 4px; }
.cdl-note { color: #a1a1a6; }
.cdl-act { border: 1px solid rgba(204,85,0,.75); background: #cc5500; color: #fff; border-radius: 999px; padding: 5px 12px; cursor: pointer; font: inherit; font-weight: 600; }
.cdl-act[data-variant="ghost"] { background: transparent; color: #f5f5f7; }
.cdl-stage { position: relative; flex: 1; min-height: 440px; border-radius: 22px; overflow: hidden; background: #050506;
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.06); }
.cdl-atmo { position: absolute; inset: 0; }
.cdl-stage .mcl-wrap { position: absolute; inset: 0; }
.cdl-foot { display: flex; gap: 16px; flex-wrap: wrap; font-size: 11.5px; color: #8e8e93; }
.cdl-ask { font: inherit; font-size: 12px; min-width: 220px; padding: 5px 11px; border-radius: 999px; border: 1px solid rgba(255,255,255,.14); background: rgba(255,255,255,.04); color: #f5f5f7; }
.cdl-foot code { color: #d1d1d6; }
.cdl-q[data-ok="true"] { color: #8fe3a8; } .cdl-q[data-ok="false"] { color: #ff9b94; }
.cdl-stage .scn[data-lab="text"] { overflow: hidden; }
.cdl-type { position: absolute; inset: 0; overflow-y: auto; padding: 26px 40px 40px; }
.cdl-type-intro { margin: 0 0 10px; color: #a1a1a6; font-size: 13px; }
.cdl-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(220px, 340px); gap: 28px; align-items: center; padding: 14px 0; border-top: 1px solid rgba(255,255,255,.08); }
.cdl-sample { color: #f5f5f7; line-height: 1.15; overflow-wrap: anywhere; }
.cdl-meta { display: grid; gap: 3px; font-size: 12px; color: #8e8e93; }
.cdl-meta b { color: #e5e5ea; font-weight: 600; }
.cdl-rings { display: flex; flex-wrap: wrap; gap: 18px 22px; }
.cdl-ring { margin: 0; display: grid; justify-items: center; gap: 8px; width: 132px; }
.cdl-ring figcaption { font-size: 12px; color: #d1d1d6; text-align: center; line-height: 1.3; }
`;

export function CreativeLab() {
  const state = useBusinessWorld();
  const world = state.status === 'ready' ? state.world : null;
  const photos = useProjectPhotos(world?.projects ?? null, world?.alternateAssets ?? []);
  const reduce = useReducedMotion() ?? false;
  const [mode, setMode] = useState<ExploreMode>('manual');
  const [scene, setScene] = useState<LabScene>('living-project');
  const [seed, setSeed] = useState(1);
  const [override, setOverride] = useState<AtmosphereId | null>(null);
  const [approved, setApproved] = useState<Approved>({});
  const [tab, setTab] = useState<ProjectContext>('overview');
  const [intent, setIntent] = useState<Intent>('cost_composition');
  const [projectId, setProjectId] = useState('P-03');
  const [scenario, setScenario] = useState<FinanceStep>('baseline');
  const [bento, setBento] = useState(false);
  const [fromId, setFromId] = useState('P-02');
  const [workers, setWorkers] = useState(2);
  const [defects, setDefects] = useState<LayoutDefect[] | null>(null);
  const [titleOverride, setTitleOverride] = useState<TitleEffectChoice | null>(null);
  const [titleApproved, setTitleApproved] = useState<TitleEffectId[]>([]);
  const [replay, setReplay] = useState(0);
  const [ringRun, setRingRun] = useState(0);
  const [presentationOverride, setPresentationOverride] = useState<PresentationId | null>(null);
  const [visualOverride, setVisualOverride] = useState<PrimitiveId | null>(null);
  const [openedRecord, setOpenedRecord] = useState(false);
  const [entrance, setEntrance] = useState<EntranceId>('zoom');
  const [entranceRun, setEntranceRun] = useState(0);
  /** Tim's beat for the composed scene (null = settled). The lab steps it the way Tim's commands will. */
  const [labBeat, setLabBeat] = useState<number | null>(null);
  const [moneyDir, setMoneyDir] = useState<DirectionId | null>(null);
  const [question, setQuestion] = useState<OwnerQuestion | null>(null);
  const [ownerLed, setOwnerLed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [moneyView, setMoneyView] = useState<'canvas' | 'previous'>('canvas');
  const [answer, setAnswer] = useState<CostCategory | null>(null);
  const [askText, setAskText] = useState('');
  const [askNote, setAskNote] = useState<string | null>(null);
  const [decision, setDecision] = useState<DecisionStatus>('pending');
  const [workStep, setWorkStep] = useState(0);
  const [evidenceId, setEvidenceId] = useState<string | null>(null);
  const [timNote, setTimNote] = useState<string | null>(null);
  const webgl2 = useMemo(() => (typeof document === 'undefined' ? false : hasWebGL2()), []);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setApproved(loadApproved()); setTitleApproved(loadApprovedTitleEffects()); }, []);
  useEffect(() => { setTitleOverride(null); setPresentationOverride(null); setVisualOverride(null); setLabBeat(null); }, [intent, projectId, scene]);
  useEffect(() => { setOverride(null); }, [scene, mode, seed, intent]);

  const project = world?.projects.find((p) => p.id === 'P-03') ?? null;
  const visible = useMemo(() => world?.projects.filter((p) => p.lifecycle !== 'completed') ?? [], [world]);
  const insight = useMemo(() => (project && world
    ? projectInsight(project, { schedule: world.schedule, crews: world.crews, orders: world.orders, timezone: world.timezone, budgets: world.budgets })
    : null), [project, world]);

  const atmoScene: AtmosphereScene = scene === 'composer' ? INTENTS.find((i) => i.id === intent)!.atmo : scene === 'money' ? 'financial'
    : scene === 'living-project' || scene === 'text' ? 'living-project' : scene;
  const directorPick = guidedAtmosphere(atmoScene, { seed: `lab:${seed}` });
  const guided = override ?? directorPick;
  const sceneLabel = scene === 'composer' ? INTENTS.find((i) => i.id === intent)!.label : SCENES.find((s) => s.id === scene)?.label ?? '';
  const isApproved = (approved[atmoScene] ?? []).includes(guided);
  const toggleApproved = () => {
    const current = approved[atmoScene] ?? [];
    const next = { ...approved, [atmoScene]: isApproved ? current.filter((a) => a !== guided) : [...current, guided] };
    setApproved(next);
    try { window.localStorage.setItem(APPROVED_KEY, JSON.stringify(next)); } catch { /* storage unavailable: kept for this session */ }
  };

  // Composer: Director → mandatory gate (or the deliberately cluttered "bento" candidate through the same gate).
  const steps = world ? financeScene(world, projectId, 'baseline')?.availableSteps ?? ['baseline'] : ['baseline'];
  const request: SceneRequest = intent === 'cost_composition' ? { intent, projectId, scenario: steps.includes(scenario) ? scenario : 'baseline' }
    : intent === 'workforce_move' ? { intent, projectId, fromProjectId: fromId, workers }
    : intent === 'evidence' ? (openedRecord && world ? { intent, projectId, evidenceIds: world.quotes.filter((q) => q.projectId === projectId).slice(0, 1).map((q) => q.evidenceId) } : { intent, projectId })
    : intent === 'compare_outcomes' ? { intent, projectId } : intent === 'project_history' ? { intent, projectId } : { intent, projectId };
  const visuals = world ? visualOptions(world, request) : [];
  const viewport = typeof window === 'undefined' ? 1440 : window.innerWidth;
  const gate: GateResult | null = useMemo(() => {
    if (!world || scene !== 'composer') return null;
    if (!bento) return composeScene(world, request, { viewportWidth: viewport, reducedMotion: reduce, visual: visualOverride ?? undefined });
    const c = composeCandidate(world, request);
    if (!c) return composeScene(world, request, { viewportWidth: viewport, reducedMotion: reduce });
    const cluttered: CandidatePlan = { ...c, heroes: [...c.heroes, ...c.heroes, { kind: 'count', value: 45, unit: '%' }], visuals: [...c.visuals, { primitive: 'number-table', caption: 'More figures', rows: [] }, { primitive: 'evidence-list', items: [] }] };
    return gatePlan(cluttered, { knownIds: knownIdsOf(world), viewportWidth: viewport, reducedMotion: reduce });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world, scene, intent, projectId, scenario, bento, viewport, reduce, fromId, workers, visualOverride, openedRecord]);

  // Presentation: every eligible 21st.dev component for this visual (lab tier included), the Director's pick marked.
  const presentations = gate?.ok ? eligiblePresentations({ visual: gate.plan.visual, openedRecord, includeLab: true }) : [];
  const presentationPick: PresentationId = gate?.ok
    ? pickPresentation({ mode: 'guided', visual: gate.plan.visual, openedRecord, seed: `lab:${intent}:${projectId}:${seed}`, viewportWidth: viewport })
    : 'default';
  const labPresentation: PresentationId = mode === 'guided' ? (presentationOverride ?? presentationPick) : 'default';
  // Guided: the combined recipe (components on one stage). A single forced component overrides it for comparison.
  const labRecipe = mode === 'guided' && world && gate?.ok && !presentationOverride && !bento
    ? recipeFor(world, request, { viewportWidth: viewport, reducedMotion: reduce }) : [];

  // Money directions: the job's money story (fail closed through the story gate), the Director's pick and why.
  // The money lab runs on the demo world + money samples (cost categories, history, the lab-only losing job).
  const moneyWorld = useMemo(() => (world ? withMoneyLabSamples(world) : null), [world]);
  const moneyStory = useMemo(() => (moneyWorld && scene === 'money' ? buildMoneyStory(moneyWorld, projectId) : null), [moneyWorld, scene, projectId]);
  const moneyVisuals = useMemo(() => (moneyWorld && moneyStory ? storyVisuals(moneyWorld, moneyStory) : null), [moneyWorld, moneyStory]);
  const moneyAssets = useMemo(() => (moneyWorld ? projectPhotoAssets(moneyWorld, photos) : []), [moneyWorld, photos]);
  // Guided Schedule (lab): the story Tim tells on the schedule; manual keeps the approved Schedule lens.
  const schedStory = useMemo(() => (world && project ? buildScheduleStory(world, project.id) : null), [world, project]);
  const [schedSession, setSchedSession] = useState<MoneySession>(startSession(0));
  useEffect(() => { setSchedSession(startSession(0)); }, [project?.id]);
  // Guided Workforce (lab): Tim moves the crews; a loan needs the owner's explicit answer; manual keeps the Workforce lens.
  const workStory = useMemo(() => (world && project ? buildWorkforceStory(world, project.id) : null), [world, project]);
  const [workSession, setWorkSession] = useState<WorkSession>({ beatIndex: 0, decision: 'pending', workStep: 0 });
  // Guided Job profile (lab): the story Tim tells when he opens a job; the entrance lab stays one click away.
  const jobStory = useMemo(() => (world && project ? buildJobProfileStory(world, project.id) : null), [world, project]);
  const [jobSession, setJobSession] = useState<MoneySession>(startSession(0));
  const [jobView, setJobView] = useState<'story' | 'entrances'>('story');
  useEffect(() => { setJobSession(startSession(0)); }, [project?.id]);
  useEffect(() => { setWorkSession({ beatIndex: 0, decision: 'pending', workStep: 0 }); }, [project?.id]);
  useEffect(() => {
    if (!workStory || workSession.decision !== 'approved' || workSession.workStep >= loanFollowUp(workStory).length - 1) return undefined;
    const id = window.setTimeout(() => setWorkSession((cur) => ({ ...cur, workStep: cur.workStep + 1 })), 1700);
    return () => window.clearTimeout(id);
  }, [workStory, workSession.decision, workSession.workStep]);
  const ask = (text: string) => {
    const r = moneyStory ? readQuestion(text) : null;
    if (!r || !moneyStory) { setAskNote("In the lab Tim only understands questions about materials, labor, equipment, subcontractors, the late delivery or switching."); return; }
    setAskNote(null); setPlaying(false); setOwnerLed(mode === 'guided');
    if ('answer' in r) { if (moneyStory.answers[r.answer]) setAnswer(r.answer); else setAskNote('This job has no cost lines for that yet.'); return; }
    const i = moneyStory.beats.findIndex((b) => b.chapter === r.chapter);
    if (i >= 0) { setAnswer(null); setLabBeat(i); } else setAskNote("This job doesn't have that in its story.");
  };
  const moneyCheck = moneyStory ? checkMoneyStory(moneyStory) : null;
  const moneyPick = moneyStory ? directMoney(moneyStory, { question: question ?? undefined, viewportWidth: viewport, hasPhoto: !!(moneyStory.photoAssetId && photos[moneyStory.photoAssetId]) }) : null;
  const moneyDirection: DirectionId = moneyDir ?? moneyPick?.direction ?? 'keynote';
  const moneyBeats = moneyStory?.beats.length ?? 1;
  // Manual opens on the job (the owner explores forward); Guided without a beat shows the settled end of Tim's story.
  const moneyBeat = Math.min(moneyBeats - 1, labBeat ?? (mode === 'manual' ? 0 : moneyBeats - 1));
  useEffect(() => { setMoneyDir(null); setOwnerLed(false); setPlaying(false); setAnswer(null); setAskNote(null); setDecision('pending'); setWorkStep(0); setEvidenceId(null); setTimNote(null); }, [projectId, scene]);
  // Tim's session for the money story (timSync.ts): the canvas follows it; decisions only from explicit owner answers.
  const session: MoneySession = { beatIndex: moneyBeat, answer, decision, workStep, guidance: ownerLed ? 'owner' : 'tim', evidenceId };
  const applySession = (s: MoneySession) => { setLabBeat(s.beatIndex); setAnswer(s.answer); setDecision(s.decision); setWorkStep(s.workStep); setEvidenceId(s.evidenceId); };
  const tim = (cmd: CanvasCommand) => {
    if (!moneyStory) return;
    const r = applyCanvasCommand(moneyStory, session, cmd);
    setPlaying(false);
    if (r.ack.status === 'applied') { applySession(r.session); if (r.session.guidance === 'owner') setOwnerLed(true); }
    setTimNote(r.ack.advance ? 'The money story is told — Tim moves on to the next agenda item.' : r.ack.status === 'applied' ? null : r.ack.reason ?? null);
  };
  const decide = (o: 'approve' | 'reject' | 'defer' | 'reconsider', source: 'owner-click' | 'owner-voice') => {
    if (!moneyStory) return;
    const r = applyDecision(moneyStory, session, o, source);
    if (r.ack.status === 'applied') applySession(r.session);
    setTimNote(r.ack.status === 'applied' ? null : r.ack.reason ?? null);
  };
  // Sample mode: the follow-up advances on a virtual clock and stops at "waiting for … to confirm" (never "done").
  useEffect(() => {
    if (decision !== 'approved' || !moneyStory) return;
    if (workStep >= followUp(moneyStory).length - 1) return;
    const id = window.setTimeout(() => setWorkStep((w) => w + 1), 1800);
    return () => window.clearTimeout(id);
  }, [decision, workStep, moneyStory]);
  // "Play like Tim": a lab stand-in for Tim's voice cadence (the real canvas is driven by Tim's next_beat command).
  useEffect(() => {
    if (!playing || scene !== 'money') return;
    if (moneyBeat >= moneyBeats - 1) { setPlaying(false); return; }
    const id = window.setTimeout(() => setLabBeat((b) => (b === null ? 0 : b + 1)), 5200);
    return () => window.clearTimeout(id);
  }, [playing, scene, moneyBeat, moneyBeats]);

  // Title effect: what Tim would play (approved effects only), or the founder's preview choice.
  const headline = gate?.ok ? gate.plan.headline : [];
  const titleAllowed = titleEffectAllowedFor(headline);
  const titlePick = pickTitleEffect({ mode: 'guided', headline, eligible: titleApproved, seed: `${intent}:${projectId}`, reducedMotion: reduce, viewportWidth: viewport, webgl2 });
  const labTitle: TitleEffectChoice = mode === 'guided' && titleAllowed ? (titleOverride ?? titlePick) : 'none';
  const titleKey = `lab:${intent}:${projectId}:${scenario}:${fromId}:${workers}:${labTitle}:${replay}`;
  const toggleTitleApproved = (id: TitleEffectId) => {
    const next = titleApproved.includes(id) ? titleApproved.filter((t) => t !== id) : [...titleApproved, id];
    setTitleApproved(next);
    try { window.localStorage.setItem(TITLE_APPROVALS_KEY, JSON.stringify(next)); } catch { /* storage unavailable: kept for this session */ }
  };

  useEffect(() => {
    setDefects(null);
    if (scene !== 'composer' || !gate?.ok) return;
    const t = window.setTimeout(() => {
      const root = stageRef.current?.querySelector('.scn') as HTMLElement | null;
      if (root) setDefects(auditLayout(root));
    }, 900);
    return () => window.clearTimeout(t);
  }, [gate, scene]);

  return (
    <div className="cdl">
      <style>{magicStageStyles}{projectFocusStyles}{canvasControlsStyles}{sceneComposerStyles}{presentationStyles}{entranceLabStyles}{moneyStageStyles}{moneyCanvasStyles}{scheduleCanvasStyles}{workforceCanvasStyles}{jobProfileCanvasStyles}{labStyles}{`.cdl-entrances { position: absolute; left: 16px; bottom: 16px; z-index: 6; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 8px 10px; border-radius: 14px; background: rgba(20,20,22,.82); }`}</style>
      <div className="cdl-bar" role="toolbar" aria-label="Creative Director Lab controls">
        <span className="cdl-tag">Creative Director Lab · dev only</span>
        <div className="cdl-group" role="group" aria-label="Mode">
          <span className="cdl-k">Mode</span>
          <button type="button" className="cdl-chip" aria-pressed={mode === 'manual'} onClick={() => setMode('manual')}>Manual</button>
          <button type="button" className="cdl-chip" aria-pressed={mode === 'guided'} onClick={() => setMode('guided')}>Guided (Tim)</button>
        </div>
        <div className="cdl-group" role="group" aria-label="Scene">
          <span className="cdl-k">Scene</span>
          {SCENES.map((s) => <button key={s.id} type="button" className="cdl-chip" aria-pressed={scene === s.id} onClick={() => setScene(s.id)}>{s.label}</button>)}
        </div>
        {scene === 'composer' && (
          <>
            <div className="cdl-group" role="group" aria-label="Intent">
              <span className="cdl-k">Intent</span>
              {INTENTS.map((i) => <button key={i.id} type="button" className="cdl-chip" aria-pressed={intent === i.id} onClick={() => setIntent(i.id)}>{i.label}</button>)}
            </div>
            <div className="cdl-group" role="group" aria-label="Job">
              <span className="cdl-k">Job</span>
              {visible.map((p) => <button key={p.id} type="button" className="cdl-chip" aria-pressed={projectId === p.id} onClick={() => setProjectId(p.id)} title={p.name}>{p.id}</button>)}
            </div>
            {intent === 'cost_composition' && (
              <div className="cdl-group" role="group" aria-label="Scenario">
                <span className="cdl-k">What-if</span>
                {SCENARIOS.map((s) => <button key={s.id} type="button" className="cdl-chip" disabled={!steps.includes(s.id)} aria-pressed={request.intent === 'cost_composition' && request.scenario === s.id} onClick={() => setScenario(s.id)}>{s.label}</button>)}
              </div>
            )}
            {intent === 'workforce_move' && (
              <div className="cdl-group" role="group" aria-label="From">
                <span className="cdl-k">From</span>
                {visible.filter((p) => p.id !== projectId).map((p) => <button key={p.id} type="button" className="cdl-chip" aria-pressed={fromId === p.id} onClick={() => setFromId(p.id)} title={p.name}>{p.id}</button>)}
                <span className="cdl-k">Workers</span>
                {[1, 2].map((n) => <button key={n} type="button" className="cdl-chip" aria-pressed={workers === n} onClick={() => setWorkers(n)}>{n}</button>)}
              </div>
            )}
            {intent === 'evidence' && (
              <button type="button" className="cdl-chip" aria-pressed={openedRecord} onClick={() => setOpenedRecord((v) => !v)}>Tim opened a record</button>
            )}
            {visuals.length > 1 && (
              <div className="cdl-group" role="group" aria-label="Visual">
                <span className="cdl-k">Visual</span>
                {visuals.map((v) => <button key={v} type="button" className="cdl-chip" aria-pressed={(visualOverride ?? visuals[0]) === v} onClick={() => setVisualOverride(v)}>{v === 'cause-chain' ? 'Cause and effect' : 'Dates'}</button>)}
              </div>
            )}
            {mode === 'guided' && presentations.length > 0 && (
              <div className="cdl-group" role="group" aria-label="Component">
                <span className="cdl-k">Component</span>
                {gate?.ok && gate.plan.visual.primitive !== 'cause-chain' && gate.plan.visual.primitive !== 'image-compare' && (
                  <button type="button" className="cdl-chip" aria-pressed={labPresentation === 'default'} onClick={() => setPresentationOverride('default')}>Built-in</button>
                )}
                {presentations.map((p) => (
                  <button key={p.id} type="button" className="cdl-chip" aria-pressed={labPresentation === p.id} onClick={() => { setPresentationOverride(p.id); setReplay((n) => n + 1); }} title={p.source}>
                    {p.label}{p.tier === 'lab' ? <small>lab</small> : p.id === presentationPick ? <small>pick</small> : null}
                  </button>
                ))}
              </div>
            )}
            {mode === 'guided' && (labPresentation !== 'default' || labRecipe.length > 0) && (
              <div className="cdl-group" role="group" aria-label="Tim's beats">
                <span className="cdl-k">Tim&apos;s beat</span>
                <button type="button" className="cdl-act" data-variant="ghost" onClick={() => { setLabBeat(0); setReplay((n) => n + 1); }}>From start</button>
                <button type="button" className="cdl-act" onClick={() => setLabBeat((b) => (b === null ? 0 : b + 1))}>Next beat</button>
                <button type="button" className="cdl-chip" aria-pressed={labBeat === null} onClick={() => setLabBeat(null)}>Settled</button>
                <span className="cdl-note">{labBeat === null ? 'settled' : `beat ${labBeat}`}</span>
              </div>
            )}
            <button type="button" className="cdl-chip" aria-pressed={bento} onClick={() => setBento((b) => !b)}>Bento test</button>
          </>
        )}
        {scene === 'money' && (
          <>
            <div className="cdl-group" role="group" aria-label="Job">
              <span className="cdl-k">Job</span>
              {(moneyWorld?.projects ?? []).map((p) => {
                const s = moneyWorld ? buildMoneyStory(moneyWorld, p.id) : null;
                return <button key={p.id} type="button" className="cdl-chip" aria-pressed={projectId === p.id} onClick={() => setProjectId(p.id)} title={p.name}>{p.id}{s ? <small>{SITUATION_LABEL[s.situation]}{labOnlyProjectIds().includes(p.id) ? ' · sample only' : ''}</small> : null}</button>;
              })}
            </div>
            <div className="cdl-group" role="group" aria-label="View">
              <span className="cdl-k">View</span>
              <button type="button" className="cdl-chip" aria-pressed={moneyView === 'canvas'} onClick={() => setMoneyView('canvas')}>Unified canvas<small>new</small></button>
              <button type="button" className="cdl-chip" aria-pressed={moneyView === 'previous'} onClick={() => setMoneyView('previous')}>Previous directions</button>
            </div>
            {moneyView === 'previous' && (
              <>
                <div className="cdl-group" role="group" aria-label="What Tim was asked">
                  <span className="cdl-k">Asked</span>
                  <button type="button" className="cdl-chip" aria-pressed={question === null} onClick={() => setQuestion(null)}>From the story</button>
                  {QUESTIONS.map((q) => <button key={q} type="button" className="cdl-chip" aria-pressed={question === q} onClick={() => { setQuestion(q); setMoneyDir(null); }}>{questionWords(q)}</button>)}
                </div>
                <div className="cdl-group" role="group" aria-label="Direction">
                  <span className="cdl-k">Direction</span>
                  {MONEY_DIRECTIONS.map((d) => (
                    <button key={d.id} type="button" className="cdl-chip" aria-pressed={moneyDirection === d.id} onClick={() => { setMoneyDir(d.id); setReplay((n) => n + 1); }} title={d.narrative}>
                      {d.label}{moneyPick?.direction === d.id ? <small>pick</small> : null}
                    </button>
                  ))}
                </div>
              </>
            )}
            {moneyView === 'canvas' && moneyStory && (
              <div className="cdl-group" role="group" aria-label="Tim's commands and the owner's answers">
                <span className="cdl-k">Tim ({timPhase(moneyStory, session)})</span>
                <button type="button" className="cdl-chip" onClick={() => tim({ action: 'next_beat' })}>next_beat</button>
                <button type="button" className="cdl-chip" onClick={() => tim({ action: 'compare', targetIds: [] })}>compare</button>
                <button type="button" className="cdl-chip" onClick={() => tim({ action: 'present_evidence', evidenceIds: [moneyStory.decision?.evidence?.id ?? moneyStory.problem?.evidence?.id ?? ''] })}>present_evidence</button>
                <button type="button" className="cdl-chip" onClick={() => tim({ action: 'restore_view' })}>restore_view</button>
                <span className="cdl-k">Owner said</span>
                <button type="button" className="cdl-chip" onClick={() => decide('approve', 'owner-voice')}>“Yes, do it”</button>
                <button type="button" className="cdl-chip" onClick={() => decide(moneyStory.decision?.kind === 'switch' ? 'reject' : 'defer', 'owner-voice')}>“No”</button>
                <button type="button" className="cdl-chip" onClick={() => decide('defer', 'owner-voice')}>“Later”</button>
                <button type="button" className="cdl-chip" onClick={() => setTimNote('No answer, so nothing is approved. Tim waits, then defers.')}>(silence)</button>
                {timNote && <span className="cdl-note">{timNote}</span>}
              </div>
            )}
            {moneyView === 'canvas' && (
              <form className="cdl-group" aria-label="Ask Tim" onSubmit={(e) => { e.preventDefault(); ask(askText); }}>
                <span className="cdl-k">Ask Tim</span>
                {SUGGESTED.map((s) => <button key={s} type="button" className="cdl-chip" onClick={() => { setAskText(s); ask(s); }}>{s}</button>)}
                <input className="cdl-ask" value={askText} onChange={(e) => setAskText(e.target.value)} placeholder="Or type a question…" aria-label="Your question" />
                {askNote && <span className="cdl-note">{askNote}</span>}
              </form>
            )}
            <div className="cdl-group" role="group" aria-label="Tim's beats">
              <span className="cdl-k">Tim</span>
              <button type="button" className="cdl-act" data-variant="ghost" onClick={() => { setLabBeat(0); setOwnerLed(false); setPlaying(false); setReplay((n) => n + 1); }}>From start</button>
              <button type="button" className="cdl-act" data-variant="ghost" onClick={() => { setOwnerLed(false); setLabBeat((b) => (b === null ? 0 : Math.min(moneyBeats - 1, b + 1))); }}>Next beat</button>
              <button type="button" className="cdl-act" onClick={() => { if (!playing && labBeat === null) { setLabBeat(0); setReplay((n) => n + 1); } setOwnerLed(false); setPlaying((v) => !v); }}>{playing ? 'Pause Tim' : 'Play like Tim'}</button>
              <span className="cdl-note">{moneyStory ? `${ownerLed ? 'Tim paused · owner exploring · ' : ''}beat ${moneyBeat + 1} of ${moneyBeats}: ${moneyStory.beats[moneyBeat].id}` : 'no money story for this job'}</span>
            </div>
          </>
        )}
        {scene === 'money' ? null : mode === 'manual' ? (
          <span className="cdl-note">Manual stays exactly as it is today{scene === 'composer' ? ' (composer shown on the plain stage)' : ''}.</span>
        ) : (
          <>
            <div className="cdl-group" role="group" aria-label="Atmosphere">
              <span className="cdl-k">Director&apos;s pick</span>
              {atmospheresFor(atmoScene, { includeLab: true }).map((a) => (
                <button key={a.id} type="button" className="cdl-chip" aria-pressed={guided === a.id} onClick={() => setOverride(a.id)} title={a.source}>
                  {a.label}{(approved[atmoScene] ?? []).includes(a.id) ? <small>approved</small> : a.labOnly ? <small>lab</small> : a.id === directorPick ? <small>pick</small> : null}
                </button>
              ))}
            </div>
            <button type="button" className="cdl-act" data-variant="ghost" onClick={() => setSeed((n) => n + 1)}>Next seed</button>
            <button type="button" className="cdl-act" onClick={toggleApproved}>{isApproved ? 'Unapprove' : 'Approve'} for {sceneLabel}</button>
            {scene === 'composer' && (
              <div className="cdl-group" role="group" aria-label="Title effect">
                <span className="cdl-k">Title</span>
                {!titleAllowed ? <span className="cdl-note">This headline has a figure or is long — it stays plain text.</span> : (
                  <>
                    {(['none', ...TITLE_EFFECTS.map((e) => e.id)] as TitleEffectChoice[]).map((id) => {
                      const spec = TITLE_EFFECTS.find((e) => e.id === id);
                      return (
                        <button key={id} type="button" className="cdl-chip" aria-pressed={labTitle === id} disabled={!!spec?.needsWebGL2 && !webgl2}
                          onClick={() => { setTitleOverride(id); setReplay((n) => n + 1); }} title={spec?.source ?? 'Regular headline, no effect'}>
                          {spec?.label ?? 'None'}
                          {spec && titleApproved.includes(spec.id) ? <small>approved</small> : spec?.disposition === 'lab' ? <small>lab</small> : id === titlePick && id !== 'none' ? <small>pick</small> : null}
                        </button>
                      );
                    })}
                    <button type="button" className="cdl-act" data-variant="ghost" onClick={() => setReplay((n) => n + 1)}>Replay</button>
                    {labTitle !== 'none' && (
                      <button type="button" className="cdl-act" onClick={() => toggleTitleApproved(labTitle)}>{titleApproved.includes(labTitle) ? 'Unapprove' : 'Approve'} {TITLE_EFFECTS.find((e) => e.id === labTitle)?.label}</button>
                    )}
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <div className="cdl-stage" ref={stageRef}>
        {!world || !project || !insight ? (
          <p style={{ padding: 24, color: '#8e8e93' }}>{state.status === 'unavailable' ? state.message : 'Loading the demo job…'}</p>
        ) : scene === 'composer' ? (
          gate?.ok
            ? <SceneComposer key={`${labPresentation}:${replay}`} plan={gate.plan} photos={photos} atmosphere={mode === 'guided' ? guided : undefined} titleEffect={labTitle} titleKey={titleKey} presentation={labPresentation} beat={labBeat ?? undefined}
              recipe={labRecipe.length ? labRecipe : undefined} />
            : <p style={{ padding: 32, color: '#ff9b94' }}>Rejected before render: {gate?.violations.map((v) => v.message).join(' ')}</p>
        ) : scene === 'money' ? (
          moneyStory && moneyVisuals && moneyCheck?.ok
            ? (
              moneyView === 'canvas' ? (
                // Scene Rise (Cinematic Hero): the money story rises onto the stage when Tim opens it.
                <SceneRise key={`${moneyStory.projectId}:${replay}`} reduce={reduce}>
                  <div className="scn" data-lab="money">
                    <MoneyCanvas story={moneyStory} session={session} assets={moneyAssets} mode={mode}
                      onDecision={(o) => decide(o, 'owner-click')}
                      onOwnerJump={(n) => { setAnswer(null); setEvidenceId(null); setLabBeat(n); setPlaying(false); setOwnerLed(mode === 'guided'); }}
                      onAsk={(c) => { setAnswer(c); setPlaying(false); if (c) setOwnerLed(mode === 'guided'); }} />
                  </div>
                </SceneRise>
              ) : (
                <div className="scn" data-lab="money">
                  <MoneyStage key={`${moneyStory.projectId}:${moneyDirection}:${replay}`} story={moneyStory} visuals={moneyVisuals} direction={moneyDirection} mode={mode}
                    beatIndex={moneyBeat} photos={photos}
                    onOwnerJump={(n) => { setLabBeat(n); setPlaying(false); setOwnerLed(mode === 'guided'); }} />
                </div>
              )
            )
            : <p style={{ padding: 32, color: '#ff9b94' }}>{moneyCheck && !moneyCheck.ok ? `The story gate refused this story: ${moneyCheck.violations.map((v) => v.message).join(' ')}` : "This job has no money story (its budget isn't complete). The regular Money scene tells it."}</p>
        ) : scene === 'text' ? (
          <div className="scn" data-lab="text">
            <div className="cdl-type">
              <p className="cdl-type-intro">The regular text set: every word on a scene uses one of these. Sizes step down with the stage height — resize the window to see it.</p>
              {TYPE_ROLES.map((r) => (
                <div key={r.role} className="cdl-row">
                  <div className="cdl-sample" style={{ fontSize: typeVar(r.role), fontWeight: r.weight, letterSpacing: r.token ? 0 : '-0.02em' }}>{SAMPLE[r.role]}</div>
                  <div className="cdl-meta">
                    <b>{r.role}</b>
                    <span>{r.use}</span>
                    <span>{r.token ? `Shared token: ${r.token}` : 'Stage display size'} · {TYPE_STEPS.map((s) => `${STEP_LABEL[s]} ${roleSize(r, s)}`).join(' · ')}</span>
                  </div>
                </div>
              ))}
              <div className="cdl-row">
                <div className="cdl-rings">
                  {(world?.projects ?? []).map((p) => (
                    <figure key={`${p.id}:${ringRun}`} className="cdl-ring">
                      <RadialProgress value={p.lifecycle === 'upcoming' ? null : p.progressPercent} size={132} name={p.name}
                        caption={p.lifecycle === 'completed' ? PROGRESS.final : PROGRESS.fromLatest} />
                      <figcaption>{p.name}</figcaption>
                    </figure>
                  ))}
                </div>
                <div className="cdl-meta">
                  <b>Radial Progress (21st.dev #47563)</b>
                  <span>How far along each job is — only what the crew reported. A job that hasn’t started says so instead of showing 0%.</span>
                  <span>Lab only for now: it joins Tim’s scenes with the job-history wave.</span>
                  <span><button type="button" className="cdl-act" data-variant="ghost" onClick={() => setRingRun((n) => n + 1)}>Replay rings</button></span>
                </div>
              </div>
            </div>
          </div>
        ) : scene === 'living-project' && mode === 'guided' && jobView === 'story' && jobStory ? (
          <>
            <SceneRise key={`job:${jobStory.projectId}:${replay}`} reduce={reduce}>
              <div className="scn" data-lab="job">
                <JobProfileCanvas story={jobStory} session={jobSession} assets={moneyAssets} mode={mode}
                  onDecision={(o) => setJobSession((cur) => (jobStory.money ? applyDecision(jobStory.money, cur, o, 'owner-click').session : cur))}
                  onOwnerJump={(n) => setJobSession((cur) => ({ ...cur, beatIndex: n }))} />
              </div>
            </SceneRise>
            <div className="cdl-entrances" role="group" aria-label="Job profile view">
              <button type="button" className="cdl-chip" aria-pressed onClick={() => setJobView('story')}>Job story</button>
              <button type="button" className="cdl-chip" aria-pressed={false} onClick={() => setJobView('entrances')}>Entrances</button>
            </div>
          </>
        ) : scene === 'living-project' ? (
          <>
            {mode === 'guided' && (
              <div className="cdl-entrances" style={{ bottom: 64 }} role="group" aria-label="Job profile view">
                <button type="button" className="cdl-chip" aria-pressed={false} onClick={() => setJobView('story')}>Job story</button>
              </div>
            )}
            <ProjectFocus key={`${project.id}:${mode}:${entrance}:${entranceRun}`} project={project} world={world} context={tab} photo={photos[project.heroAssetId]} insight={insight}
              origin={null} phase="enter" onEntered={() => undefined} onExited={() => undefined} atmosphere={mode === 'manual' ? 'photo' : guided}
              entrance={mode === 'guided' ? entrance : 'flip'} strip={(world.projects ?? []).filter((p) => p.id !== project.id).map((p) => photos[p.heroAssetId]).filter((u): u is string => !!u)} />
            <div className="cdl-entrances" role="group" aria-label="Enter project">
              <span className="cdl-k">Enter project</span>
              {(['flip', ...ENTRANCES.map((e) => e.id)] as EntranceId[]).map((id) => {
                const spec = ENTRANCES.find((e) => e.id === id);
                return (
                  <button key={id} type="button" className="cdl-chip" aria-pressed={entrance === id} title={spec?.source ?? 'Shared-layout growth (approved)'}
                    onClick={() => { setEntrance(id); setEntranceRun((n) => n + 1); }}>
                    {spec?.label ?? 'Grow from bubble'}{spec?.tier === 'lab' ? <small>lab</small> : null}
                  </button>
                );
              })}
              <button type="button" className="cdl-act" data-variant="ghost" onClick={() => setEntranceRun((n) => n + 1)}>Replay</button>
            </div>
            <FloatingRemote mode="project" value={tab} onChange={setTab} />
          </>
        ) : (
          <>
            {mode === 'guided' && <div className="cdl-atmo" style={atmosphereStyle(guided, photos[project.heroAssetId])} aria-hidden="true" />}
            <div className="mcl-wrap" data-lens={scene}>
              {scene === 'schedule' && mode === 'guided' && schedStory
                ? (
                  <SceneRise key={`sched:${schedStory.projectId}:${replay}`} reduce={reduce}>
                    <div className="scn" data-lab="schedule">
                      <ScheduleCanvas story={schedStory} session={schedSession} assets={moneyAssets} mode={mode}
                        onDecision={(o) => setSchedSession((cur) => (schedStory.money ? applyDecision(schedStory.money, cur, o, 'owner-click').session : cur))}
                        onOwnerJump={(n) => setSchedSession((cur) => ({ ...cur, beatIndex: n }))} />
                    </div>
                  </SceneRise>
                )
                : scene === 'schedule'
                ? <ScheduleLens world={world} projects={visible} photos={photos} onOpen={() => setScene('living-project')} />
                : scene === 'workforce' && mode === 'guided' && workStory
                ? (
                  <SceneRise key={`work:${workStory.projectId}:${replay}`} reduce={reduce}>
                    <div className="scn" data-lab="workforce">
                      <WorkforceCanvas story={workStory} session={workSession} assets={moneyAssets} mode={mode}
                        onDecision={(o) => setWorkSession((cur) => ({ ...cur, decision: answerLoan(cur.decision, o), workStep: o === 'reconsider' ? 0 : cur.workStep }))}
                        onOwnerJump={(n) => setWorkSession((cur) => ({ ...cur, beatIndex: n }))} />
                    </div>
                  </SceneRise>
                )
                : <WorkforceLens world={world} projects={visible} photos={photos} onOpen={() => setScene('living-project')} />}
            </div>
          </>
        )}
      </div>

      <div className="cdl-foot">
        {scene === 'composer' && gate && (
          <span className="cdl-q" data-ok={gate.ok && (defects?.length ?? 0) === 0}>
            Quality: gate {gate.ok ? 'passed' : 'rejected'}{gate.violations.length ? ` · ${gate.violations.map((v) => `${v.code}${v.fixed ? ' (fixed)' : ''}`).join(', ')}` : ''}
            {gate.ok && ` · layout ${defects === null ? 'checking…' : defects.length === 0 ? 'clean' : defects.map((d) => `${d.code}: ${d.detail}`).join('; ')}`}
          </span>
        )}
        {scene === 'money' && moneyCheck && moneyStory && (
          <>
            <span className="cdl-q" data-ok={moneyCheck.ok}>Story gate: {moneyCheck.ok ? 'passed' : moneyCheck.violations.map((v) => v.code).join(', ')} · {SITUATION_LABEL[moneyStory.situation]}</span>
            {moneyPick && <span>Director: <code>{moneyPick.direction}</code> — {moneyPick.reasons.join(' ')}</span>}
          </>
        )}
        {mode === 'guided' && scene !== 'money' && <span>Showing: <code>{ATMOSPHERES.find((a) => a.id === guided)?.source}</code> · seed {seed}</span>}
        <span>Guided approvals: <code>{JSON.stringify(approved)}</code></span>
      </div>
    </div>
  );
}
