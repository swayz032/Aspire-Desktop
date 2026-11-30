import { aspireDockSelection } from '@/components/ui/3d-frosted-glass-dock.web';
import { depthConversationPalette } from './depthFinanceStyles';

export const depthServiceStyles = `
.depth-cockpit-slide[data-slide="service"] {
  width: min(79vw, 1240px); height: min(77dvh, calc(100dvh - 156px), 730px);
  border: 1px solid #9dbbdf77;
  background: radial-gradient(ellipse at 18% 35%, #38363870, transparent 54%),
    radial-gradient(ellipse at 64% 115%, #1741824a, transparent 52%), linear-gradient(122deg,#262830ed,#12151cec 60%,#171b24f0);
  backdrop-filter: blur(28px) saturate(.82); -webkit-backdrop-filter: blur(28px) saturate(.82);
  box-shadow: 0 28px 75px #090909a1, 0 0 24px #4d8cff32, inset 0 1px #d5e4ff52, inset 0 -1px #398aff7c;
}
.depth-service {
  --service-muted: #aebbd0; --service-line: #a8c4ec29;
  --tim-orange: #d17237; --tim-orange-highlight: #f5a673; --tim-orange-deep: #a4481d;
  box-sizing: border-box; height: 100%; display: flex; flex-direction: column; gap: clamp(10px,1.6dvh,17px);
  padding: clamp(14px,1.9vw,26px); color: #f4f7ff; font-variant-numeric: tabular-nums;
}
.depth-service h2,.depth-service h3,.depth-service p { margin: 0; }
.depth-service-scroll { flex: 1; min-height: 0; overflow: auto; scrollbar-width: thin; touch-action: pan-y; }
.depth-service-body { min-height: 100%; display: grid; grid-template-columns: minmax(0,.94fr) minmax(0,1.2fr); gap: clamp(12px,1.6vw,22px); }
.depth-service-tim { min-width: 0; display: flex; flex-direction: column; padding: 8px clamp(12px,2vw,28px) 4px 5px; border-right: 1px solid var(--service-line); }
.depth-service-tim header { display: flex; align-items: center; gap: 12px; }
.depth-service-tim header h2 { font-size: clamp(23px,2.3vw,32px); font-weight: 650; line-height: 1.04; letter-spacing: -.03em; }
.depth-service-tim header p { margin-top: 4px; color: #f4cdb1; font-size: 12px; }
.depth-service-avatar { display: grid; flex: none; place-items: center; width: 43px; height: 43px; border-radius: 50%; background: linear-gradient(145deg,var(--tim-orange-deep),#492315); box-shadow: inset 0 0 0 1px #d17237a8; font-size: 18px; }
.depth-service-sample { margin-left: auto; color: var(--service-muted); font-size: 11px; white-space: nowrap; }
.depth-service-orb { position: relative; flex: 1; min-height: 143px; isolation: isolate; }
.depth-service-orb::before { content: ''; position: absolute; inset: 4% 4%; background: radial-gradient(ellipse at center,#f78a2328, transparent 67%); }
.depth-service-orb :is(img,video) { position: absolute; inset: 6% 0; width: 100%; height: 88%; object-fit: contain; }
.depth-service-orb[data-live="true"] > :is(video, img) { visibility: hidden; }
.depth-service-live-video {
  position: absolute; top: 50%; left: 50%; width: 124%; height: 112%; z-index: 1; pointer-events: auto;
  transform: translate(-50%, -50%); border: 0; background: transparent; opacity: 0; transition: opacity 320ms cubic-bezier(0.23,1,0.32,1);
}
.depth-service-live-video[data-connected="true"] { opacity: 1; }
.depth-cockpit-slide .depth-service-conversation button:not(:disabled) { cursor: pointer; }
.depth-cockpit-slide .depth-service-conversation button:not(:disabled):hover { border-color: #e8a06d99; }
.depth-service-conversation { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 7px; }
.depth-cockpit-slide .depth-service-conversation button {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; min-height: 59px; padding: 6px 4px;
  border: 1px solid ${depthConversationPalette.border}; border-radius: 12px; background: ${depthConversationPalette.background};
  box-shadow: ${depthConversationPalette.shadow}; font-size: clamp(10px,1.05vw,13px); line-height: 1.2; cursor: default;
}
.depth-service-conversation svg { color: var(--tim-orange); flex: none; }
.depth-service .depth-service-availability { margin: 9px 0 5px; text-align: center; color: var(--service-muted); font-size: 11px; }
.depth-service-right { display: flex; flex-direction: column; gap: clamp(8px,1.3dvh,13px); min-width: 0; }
.depth-service-panel {
  flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; padding: clamp(10px,1.12vw,15px);
  border: 1px solid var(--service-line); border-radius: 15px; background: linear-gradient(142deg,#1c2431,#12161ef2 75%); box-shadow: inset 0 1px #d0e5ff1a,0 7px 22px #090e1568;
}
.depth-service-panel header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.depth-service-panel header h2 { display: flex; align-items: center; gap: 8px; font-size: clamp(14px,1.27vw,18px); font-weight: 640; }
.depth-service-panel header h2 svg { color: var(--tim-orange); flex: none; filter: drop-shadow(0 0 6px #d1723787); }
.depth-cockpit-slide .depth-service-panel header button {
  display: inline-flex; align-items: center; gap: 4px; min-height: 27px; padding: 0 7px;
  border: 1px solid #ed9d6599; border-radius: 8px; color: #fff1e5; font-size: 11px; white-space: nowrap;
  background: linear-gradient(155deg,var(--tim-orange-deep),#783619); box-shadow: inset 0 1px #ffcb9d44,0 3px 9px #1108054d;
}
.depth-cockpit-slide .depth-service-panel header button:hover { filter: brightness(1.15); border-color: #ffc28dcc; }
.depth-service-job-metrics { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); padding: 8px 0 10px; border-bottom: 1px solid var(--service-line); }
.depth-service-job-metrics > div { display: flex; align-items: center; gap: clamp(5px,.7vw,10px); min-width: 0; }
.depth-service-job-metrics > div + div { padding-left: clamp(5px,.85vw,12px); border-left: 1px solid var(--service-line); }
.depth-service-job-metrics > div > div { display: grid; gap: 3px; }
.depth-service-job-metrics strong,.depth-service-marketing-metrics strong { font-size: clamp(22px,2.2vw,32px); line-height: 1; font-weight: 680; letter-spacing: -.04em; }
.depth-service-job-metrics > div > div > span,.depth-service-marketing-metrics span { color: #e4cec0; font-size: 11px; line-height: 1.2; }
.depth-service-metric-icon { flex: none; display: grid; place-items: center; width: 33px; height: 33px; border-radius: 50%; background: #ff8b3e38; color: #ffc184; }
.depth-service-metric-icon[data-color="violet"] { background: #9359ff31; color: #bb96ff; }
.depth-service-metric-icon[data-color="ruby"] { background: #fb536c38; color: #ff9bab; }
.depth-service-panel h3 { color: #edf3ff; font-size: 12px; font-weight: 620; }
.depth-service-status { display: grid; grid-template-columns: clamp(94px,14dvh,134px) minmax(0,1fr); align-items: center; gap: clamp(10px,1.5vw,24px); flex: 1; }
.depth-service-donut { aspect-ratio: 1; position: relative; width: 100%; }
.depth-service-donut svg { position: absolute; inset: 0; width: 100%; height: 100%; filter: drop-shadow(0 0 9px #ed8b5152); }
.depth-service-donut circle { transition: opacity .2s ease, stroke-width .2s ease; }
.depth-service-donut > div { position: absolute; inset: 11% 17% 19%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; }
.depth-service-donut strong { font-size: clamp(24px,2.6vw,37px); letter-spacing: -.04em; line-height: 1; }
.depth-service-donut span { color: #e6cec1; font-size: 11px; text-align: center; }
.depth-service-status-key { display: grid; gap: 3px; }
.depth-cockpit-slide .depth-service-status-key button {
  display: grid; grid-template-columns: 7px minmax(0,1fr) 2ch 4ch; align-items: center; gap: 8px;
  min-height: 25px; padding: 2px 5px; border: 1px solid transparent; border-radius: 6px; background: transparent; text-align: left; font-size: 12px;
}
.depth-cockpit-slide .depth-service-status-key button:is(:hover,[aria-pressed="true"]) { border-color: #e9a87377; background: #a060322f; }
.depth-service-status-key i { height: 7px; border-radius: 50%; }
.depth-service-status-key strong { font-size: 14px; font-weight: 680; }
.depth-service-status-key small { text-align: right; color: #edcdb8; font-size: 12px; }
.depth-service-marketing { background: radial-gradient(ellipse at right bottom,#17487746,transparent 64%),linear-gradient(145deg,#1c2533,#12161f 74%); }
.depth-service-marketing-metrics { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: clamp(4px,.55vw,8px); }
.depth-service-marketing-metrics > div { min-width: 0; display: grid; align-content: start; gap: 6px; padding: clamp(5px,.7vw,10px); border-radius: 9px; border: 1px solid #b2ccf12e; background: #a3c6fd0a; }
.depth-service-marketing-metrics strong { font-size: clamp(18px,1.94vw,28px); overflow-wrap: anywhere; }
.depth-service-marketing-metrics > div:first-child strong { color: var(--tim-orange-highlight); }
.depth-service-trend-title { display: flex; justify-content: space-between; gap: 6px; align-items: baseline; }
.depth-service-trend-title > span { color: var(--service-muted); font-size: 11px; white-space: nowrap; }
.depth-service-trend-title strong { color: var(--tim-orange-highlight); }
.depth-service-trend { display: flex; flex: 1; gap: 6px; min-height: 82px; }
.depth-service-axis { display: flex; width: 19px; flex: none; flex-direction: column; justify-content: space-between; padding: 3px 0; text-align: right; color: var(--service-muted); font-size: 10px; }
.depth-service-plot { position: relative; min-width: 0; flex: 1; }
.depth-service-plot svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.depth-service-line { filter: drop-shadow(0 0 4px #d17237c8); }
.depth-cockpit-slide .depth-service-plot button { position: absolute; display: grid; place-items: center; transform: translate(-50%,-50%); width: 23px; height: 23px; padding: 0; border: 0; border-radius: 50%; background: transparent; }
.depth-service-plot button::after { content: ''; width: 8px; height: 8px; border: 1px solid #ffd7b6; border-radius: 50%; background: var(--tim-orange); }
.depth-service-plot button:is(:hover,[aria-pressed="true"])::after { width: 10px; height: 10px; background: #ffd9bd; box-shadow: 0 0 0 3px #d1723777,0 0 9px #f5a673; }
.depth-service-dates { display: flex; justify-content: space-between; margin-left: 25px; color: var(--service-muted); font-size: 10px; }
.depth-service footer { display: flex; flex: none; justify-content: center; }
.depth-cockpit-slide button.depth-service-enter {
  display: inline-flex; align-items: center; justify-content: center; gap: 10px; width: min(100%,304px); min-height: 46px;
  padding: 0 18px; border: 1px solid ${aspireDockSelection.border}; border-radius: 24px; color: #fff;
  background: ${aspireDockSelection.background}; font-size: clamp(14px,1.5vw,18px); font-weight: 600;
  box-shadow: 0 6px 21px #0b20466b,inset 0 1px 1px #fff4,inset 0 -1px #000a;
}
.depth-service-enter svg { color: ${aspireDockSelection.icon}; }
.depth-cockpit-slide button.depth-service-enter:hover { filter: brightness(1.16); }
@media (max-width: 760px) {
  .depth-cockpit-slide[data-slide="service"] { width: calc(100vw - 38px); height: min(77dvh, calc(100dvh - 152px)); border-radius: 20px; }
  .depth-service-body { grid-template-columns: minmax(0,1fr); }
  .depth-service-tim { padding: 5px 0 12px; border-right: 0; border-bottom: 1px solid var(--service-line); }
  .depth-service-orb { flex: none; height: 178px; }
  .depth-service-metric-icon { width: 26px; height: 26px; }
  .depth-service-marketing-metrics { grid-template-columns: repeat(2,minmax(0,1fr)); }
}
@media (prefers-reduced-motion: reduce) { .depth-service-donut circle { transition: none; } }
`;
