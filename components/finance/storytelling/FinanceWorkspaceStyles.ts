import {
  FRONT_DESK_CARD,
  FRONT_DESK_GLASS,
} from "../../front-desk/frontDeskCardStyles";
export const FINANCE_WORKSPACE_CSS = `
.finance-story-office{overflow-anchor:none;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.finance-workspace-columns{display:grid;grid-template-columns:minmax(0,3fr) minmax(270px,1fr);gap:22px;align-items:start;overflow:clip;padding:4px}
.finance-cube-scene{position:relative;min-width:0;isolation:isolate}
.finance-cube{position:absolute;inset:0;transform-style:preserve-3d;pointer-events:none}
.finance-cube-face{position:absolute;inset:0 0 auto;backface-visibility:hidden;pointer-events:auto;min-width:0;background:#0a0a0a;border-radius:24px}
.finance-cube-face[inert]{pointer-events:none}
.finance-cube-back{height:100%}.finance-face-scroll{height:100%;overflow-y:auto;scrollbar-width:thin;padding:1px 5px 1px 1px;transform:translateZ(0)}.finance-cube-scene{transition:height 180ms ease}
.finance-persistent-column{position:relative;min-width:0;display:grid;gap:18px;z-index:2}
.finance-persistent-column .finance-finn-panel{min-height:0;grid-template-rows:auto auto auto}
.finance-persistent-column .finance-finn-orb{max-width:320px}
.finance-persistent-column .finance-finn-identity{justify-content:flex-start}
.finance-persistent-column .finance-finn-note{font-size:15px;line-height:1.55;color:#eeeef2}
.finance-back-stories{position:sticky;top:0;z-index:3;display:flex;align-items:center;gap:10px;border:1px solid #ffffff30;border-radius:24px;padding:12px 18px;color:#fff;background:#080809;min-height:46px;margin:0 0 20px}
.finance-intelligence{min-width:0;color:#fff}
.finance-intelligence-heading>span{font-size:13px;letter-spacing:.16em;color:var(--story-accent);font-weight:600}
.finance-intelligence-heading h2{font-size:clamp(30px,3vw,44px);letter-spacing:-1px;line-height:1.15;margin:12px 0}
.finance-intelligence p{font-size:16px;line-height:1.6;color:#eeeeF2}
.finance-primary-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:24px 0}
.finance-primary-metrics article,.finance-main-visual,.finance-intelligence-explanation,.finn-workspace{background:${FRONT_DESK_GLASS.background};background-image:${FRONT_DESK_GLASS.image};border:1px solid ${FRONT_DESK_GLASS.border};border-radius:${FRONT_DESK_CARD.radius}px;padding:22px;min-width:0}
.finance-primary-metrics article{display:flex;flex-direction:column;gap:10px}
.finance-primary-metrics article>span{font-size:16px;line-height:1.4;color:#f1f1f5}
.finance-primary-metrics article>strong{font-size:clamp(28px,3vw,42px);font-weight:550;letter-spacing:-1px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.finance-primary-metrics small,.finance-main-visual small{font-size:14px;line-height:1.5;color:#d8d8e0}
.finance-main-visual{padding:26px;margin:0 0 20px}
.finance-main-visual h3{font-size:23px;font-weight:500;margin-bottom:24px}
.finance-metric-bars{display:grid;gap:24px}
.finance-metric-bars button{position:relative;display:grid;grid-template-columns:1fr auto;gap:10px;width:100%;padding:16px;border:1px solid #ffffff16;background:#000;border-radius:12px;text-align:left;color:#fff}
.finance-metric-bars button[aria-pressed=true]{border-color:var(--story-accent)}
.finance-metric-bars span{font-size:17px}.finance-metric-bars strong{font-size:24px;font-variant-numeric:tabular-nums}
.finance-metric-bars i{display:block;grid-column:1/-1;height:12px;background:var(--story-accent);border-radius:8px;min-width:2px;box-shadow:0 0 15px color-mix(in srgb,var(--story-accent) 20%,transparent)}
.finance-metric-bars small{grid-column:1/-1}
.finance-transaction-chart{margin-bottom:25px}.finance-transaction-chart svg{display:block;width:100%;height:auto;margin:18px 0}.finance-chart-value{display:grid;gap:8px}.finance-chart-value span{font-size:16px}.finance-chart-value strong{font-size:36px;font-variant-numeric:tabular-nums}.finance-transaction-chart label{display:grid;gap:14px;font-size:16px}.finance-transaction-chart input{width:100%;accent-color:var(--story-accent);min-height:44px}.finance-empty-chart{padding:32px 8px;min-height:130px;display:flex;align-items:center}
.finance-week-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;margin-bottom:20px}
.finance-week-days button{border:1px solid #ffffff24;background:#000;color:#fff;border-radius:12px;padding:15px 3px;display:grid;gap:9px;min-height:80px}.finance-week-days strong{font-size:25px}.finance-week-days span{font-size:14px}
.finance-week-days [aria-pressed=true],.finance-tax-path [aria-pressed=true]{border-color:var(--story-accent);background:color-mix(in srgb,var(--story-accent) 10%,black)}
.finance-event-list{display:grid;gap:10px}.finance-event-list button{display:grid;grid-template-columns:auto 1fr auto;gap:15px;text-align:left;color:#fff;background:#000;border:1px solid #ffffff18;border-radius:12px;padding:17px;font-size:16px}.finance-event-list small{display:block;margin-top:7px}.finance-event-detail{grid-column:1/-1;overflow-wrap:anywhere}.finance-event-list strong{font-size:20px}
.finance-flow{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:24px}.finance-flow span{border:1px solid #ffffff28;border-radius:12px;padding:16px;font-size:17px}.finance-flow b{color:var(--story-accent);font-size:24px}.finance-reconciliation>button{display:block;width:100%;padding:18px;background:#000;color:#fff;border:1px solid #ffffff20;border-radius:12px;margin-bottom:10px;text-align:left;font-size:17px}
.finance-tax-path>div{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:22px}.finance-tax-path button{border:1px solid #ffffff24;border-radius:12px;background:#000;color:#fff;padding:20px;font-size:18px;text-align:left;line-height:1.4}.finance-tax-path small{display:block;margin-top:9px}.finance-tax-path p+p{margin-top:15px}
.finance-plan-inputs{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:20px 0}.finance-plan-inputs label{font-size:16px;line-height:1.5}.finance-plan input{width:100%;margin-top:8px;padding:14px;background:#050506;color:#fff;border:1px solid #ffffff40;border-radius:10px;font-size:24px;font-variant-numeric:tabular-nums}.finance-plan-track{height:18px;background:#202024;border-radius:10px;overflow:hidden;margin:24px 0}.finance-plan-track span{display:block;height:100%;background:var(--story-accent);border-radius:10px}
.finance-intelligence-explanation{margin-bottom:20px}.finance-intelligence-explanation strong{display:block;color:var(--story-accent);font-size:17px;margin-bottom:10px}
.finance-intelligence .finance-story-detail{background:#000;border-color:${FRONT_DESK_GLASS.border};border-radius:14px}.finance-intelligence .finance-story-detail>h2{font-family:inherit;font-weight:500;font-size:23px;line-height:1.3}.finance-intelligence .finance-fact-source{color:#dddde5;font-size:14px}
.finance-source-recovery{padding:18px;border:1px solid #ffffff28;border-radius:14px;margin-top:20px;display:flex;gap:10px;flex-wrap:wrap}.finance-source-recovery p{flex-basis:100%}.finance-source-recovery button,.finance-work-item button,.finance-work-result a{border:1px solid #ffffff38;color:#fff;background:#080809;border-radius:12px;padding:11px 13px;min-height:44px;font-size:15px}
.finn-workspace{padding:20px}.finance-workspace-heading{display:flex;align-items:center;justify-content:space-between;gap:10px}.finance-workspace-heading h2{font-size:22px;font-weight:500}.finance-workspace-heading>button{background:transparent;border:1px solid #ffffff28;border-radius:50%;width:44px;height:44px;color:#fff;font-size:24px}
.finance-workspace-caption{font-size:14px!important;line-height:1.55!important;color:#d9d9e1;margin:12px 0!important}
.finance-work-tabs{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:18px 0}.finance-work-tabs button{min-height:44px;padding:10px 7px;border:1px solid #ffffff20;border-radius:12px;background:#000;color:#f1f1f5;font-size:14px;line-height:1.4}.finance-work-tabs [aria-selected=true]{border-color:var(--story-accent);color:#fff;background:#ffffff09}
.finance-work-items{min-width:0}.finance-work-items>p{font-size:15px;line-height:1.6;color:#eeeef2;padding:12px 0}.finance-work-item{padding:18px 0;border-bottom:1px solid #ffffff20}.finance-work-item h3{font-size:17px;line-height:1.4;overflow-wrap:anywhere}.finance-work-meta{display:grid;gap:7px;color:#e1e1e8;font-size:14px;line-height:1.5;margin:10px 0}.finance-work-meta>span{text-transform:capitalize}.finance-work-item>p{font-size:15px;color:#eeeef2;margin:10px 0}.finance-work-related{display:block;color:var(--story-accent);font-size:14px;margin-bottom:8px}.finance-work-result{display:grid;gap:13px;margin-top:16px;overflow-wrap:anywhere;font-size:14px;line-height:1.6;color:#e8e8ee}.finance-work-result p{font-size:15px}.finance-work-result a{text-decoration:none}
.finance-workspace-columns .finance-story-card{padding:20px;min-height:230px}.finance-workspace-columns .finance-story-card h3{font-size:26px}.finance-workspace-columns .finance-story-card p{font-size:15px;max-width:calc(100% - 32px)}.finance-workspace-columns .finance-story-arrow{width:34px;height:34px;right:12px;bottom:18px}
.finance-chart-grid{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(230px,1fr);gap:24px;align-items:start}.finance-chart-grid .finance-metric-bars{gap:10px}.finance-chart-grid .finance-metric-bars button{padding:14px;gap:7px}.finance-breakdown-ring{padding:22px;border:1px solid #ffffff14;border-radius:14px;background:#000}.finance-breakdown-ring h4{margin:0 0 12px;font-size:18px;font-weight:500}.finance-breakdown-ring svg{width:100%;max-width:280px;display:block;margin:auto}.finance-breakdown-ring button{display:grid;grid-template-columns:8px 1fr;align-items:center;gap:8px;width:100%;padding:12px 0;background:transparent;border:0;color:#fff;text-align:left;font-size:15px}.finance-breakdown-ring button i{height:8px;width:8px;border-radius:50%}.finance-breakdown-ring button strong{grid-column:2;font-size:21px}.finance-breakdown-ring p{font-size:14px;margin-top:14px}.finance-primary-metrics{grid-template-columns:repeat(4,minmax(0,1fr))}.finance-primary-metrics article{padding:18px}.finance-primary-metrics article>strong{font-size:34px}.finance-primary-metrics small{font-size:14px;color:#e2e2e9}
.finn-workspace{padding:22px;background:#050506}.finance-workspace-heading h2{font-size:23px;font-weight:550;letter-spacing:-.5px}.finance-workspace-caption{color:#ebebf0;font-size:15px!important}.finance-work-summary{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:20px 0}.finance-work-summary button{display:flex;flex-direction:column;gap:9px;align-items:flex-start;padding:16px;border:1px solid #ffffff12;border-radius:14px;background:#ffffff03;color:#fff;text-align:left}.finance-work-summary strong{font-size:30px;line-height:1;font-weight:500;font-variant-numeric:tabular-nums}.finance-work-summary span{font-size:14px;line-height:1.4;color:#eeeef2}.finance-work-tabs{gap:6px}.finance-work-tabs button{border-radius:10px;font-size:14px;padding:10px 5px}.finance-work-items{max-height:none;overflow:visible}.finance-work-item{padding:19px 0}.finance-work-title{display:flex;align-items:flex-start;gap:12px}.finance-work-title>div{min-width:0}.finance-work-title h3{font-size:16px;font-weight:550;line-height:1.5;overflow-wrap:break-word}.finance-work-icon{display:grid;place-items:center;width:34px;height:34px;flex-shrink:0;border-radius:11px;border:1px solid #ffffff16;color:var(--story-accent);background:#ffffff04}.finance-work-status{display:block;margin-top:6px;font-size:13px;color:#eeeeF2}.finance-work-item[data-status=attention] .finance-work-icon{color:#ffba76}.finance-work-item[data-status=completed] .finance-work-icon{color:#70dfb0}.finance-work-description{font-size:15px!important;line-height:1.6!important;color:#e1e1e9!important;margin:14px 0!important}.finance-work-meta{display:flex;justify-content:space-between;gap:10px;margin:12px 0;color:#dddde5;font-size:13px}.finance-work-item>button{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:10px 0;border:0;background:transparent;border-radius:0;font-size:14px;color:#fff}.finance-work-more{width:100%;padding:13px;margin-top:12px;border:1px solid #ffffff25;border-radius:12px;color:#fff;background:#ffffff05;font-size:15px;min-height:44px}.finance-workspace-footnote{font-size:13px!important;line-height:1.6!important;color:#d7d7df;margin-top:18px!important}.finance-work-result{border:1px solid #ffffff16;padding:14px;border-radius:12px;background:#ffffff03}.finance-work-technical{font-size:13px!important;color:#d7d7df!important;overflow-wrap:anywhere}
@media(max-width:1100px){.finance-workspace-columns{grid-template-columns:minmax(0,2.4fr) minmax(260px,1fr);gap:16px}.finance-workspace-columns .finance-story-card{flex-basis:calc((100% - 16px)/2)}.finance-workspace-columns .finance-stage-copy{padding:30px}.finance-workspace-columns .finance-stage-copy h1{font-size:44px}.finance-stage-pills{gap:8px}.finance-stage-pill{padding:12px 15px}.finance-primary-metrics article{padding:18px}}
@media(max-width:800px){.finance-primary-metrics{grid-template-columns:1fr 1fr}.finance-chart-grid{grid-template-columns:1fr}.finance-workspace-columns{grid-template-columns:1fr}.finance-persistent-column{grid-template-columns:1fr 1fr;align-items:start}.finance-persistent-column .finance-finn-panel{display:grid;grid-template-columns:1fr;gap:15px}.finance-primary-metrics{gap:12px}}
@media(max-width:520px){.finance-persistent-column{grid-template-columns:1fr}.finance-workspace-columns{padding:0}.finance-workspace-columns .finance-story-card{flex-basis:88%}.finance-workspace-columns .finance-stage-copy{padding:28px 22px}.finance-workspace-columns .finance-stage-copy h1{font-size:38px}.finance-workspace-columns .finance-stage-pill{font-size:14px;padding:11px 12px}.finance-primary-metrics article{padding:15px}.finance-primary-metrics article>strong{font-size:28px}.finance-main-visual{padding:18px}.finance-metric-bars button{grid-template-columns:1fr}.finance-metric-bars strong{font-size:25px}.finance-plan-inputs,.finance-tax-path>div{grid-template-columns:1fr}.finance-event-list button{grid-template-columns:1fr}.finance-week-days{gap:4px}.finance-week-days span{font-size:13px}.finance-week-days strong{font-size:21px}}

/* Compact operations rail: visual status, single-line tabs and two short work rows. */
.finance-persistent-column{gap:14px}
.finance-persistent-column .finance-finn-panel{padding:16px;gap:12px;border-radius:18px}
.finance-persistent-column .finance-finn-identity{gap:2px}
.finance-persistent-column .finance-finn-orb{width:100%;max-width:none;aspect-ratio:auto;height:160px}
.finance-persistent-column .finance-finn-orb video{object-fit:contain}
.finance-persistent-column .finance-finn-identity h2{font-size:22px}
.finance-persistent-column .finance-finn-identity p{font-size:13px;margin-top:3px}
.finance-persistent-column .finance-finn-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;grid-row:2}
.finance-persistent-column .finance-finn-actions button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;min-height:62px;padding:9px 4px;font-size:14px;border-radius:12px;background:#ffffff05;border:1px solid #ffffff14}
.finance-persistent-column .finance-finn-actions button:hover{background:#ffffff12;border-color:#ffffff38}
.finance-finn-context{grid-row:3;color:#eeeef4;font-size:13px;border-top:1px solid #ffffff12;padding-top:10px}
.finance-finn-context summary{cursor:pointer;min-height:24px;line-height:24px}.finance-finn-context p{margin-top:9px!important}
.finance-finn-context .finance-context-test{margin-top:10px;padding:7px 12px;border:1px solid #c2995559;border-radius:8px;background:#e5b65d12;color:#f5d59b;font:inherit;cursor:pointer}
.finance-finn-context .finance-context-test:hover:not(:disabled){background:#e5b65d24}
.finance-finn-context .finance-context-test:disabled{opacity:.45;cursor:default}
.finance-compact-workspace{padding:18px;border-radius:18px;background:radial-gradient(ellipse at 10% 0%,#ffffff05,transparent 65%),#050506}
.finance-ops-heading{display:flex;align-items:center;gap:9px}.finance-ops-heading>svg{color:var(--story-accent)}
.finance-compact-workspace .finance-workspace-heading h2{font-size:19px;letter-spacing:-.4px}
.finance-compact-workspace .finance-workspace-heading>button{width:32px;height:32px;border:1px solid #ffffff1c;display:grid;place-items:center}
.finance-ops-visual{display:flex;align-items:center;gap:16px;padding:18px 0}
.finance-ops-ring{position:relative;width:76px;height:76px;flex-shrink:0}.finance-ops-ring svg{width:100%;height:100%}.finance-ops-ring>strong{position:absolute;inset:0;display:grid;place-items:center;font-size:27px;font-weight:500;font-variant-numeric:tabular-nums}
.finance-ops-counts{flex:1;min-width:0}.finance-ops-counts>span{font-size:14px;font-weight:500}.finance-ops-counts>div{display:grid;gap:5px;margin-top:8px}.finance-ops-counts button{width:100%;padding:0;border:0;display:grid;grid-template-columns:7px 1fr auto;align-items:center;gap:8px;color:#eeeef4;background:transparent;text-align:left;font-size:13px;min-height:19px}.finance-ops-counts button i{width:6px;height:6px;border-radius:50%}.finance-ops-counts strong{font-size:15px;font-weight:500;font-variant-numeric:tabular-nums}
.finance-compact-workspace .finance-work-tabs{display:flex;gap:3px;padding:4px;background:#ffffff06;border:1px solid #ffffff12;border-radius:12px;margin:0 0 8px}
.finance-compact-workspace .finance-work-tabs button{display:flex;align-items:center;justify-content:center;gap:5px;flex:1;min-width:0;min-height:40px;border:0;padding:6px 3px;background:transparent;border-radius:8px;color:#e4e4ed;font-size:13px;line-height:1.2}
.finance-compact-workspace .finance-work-tabs button[aria-selected=true]{background:#f3f3f5;color:#111216;box-shadow:0 2px 8px #0003}
.finance-compact-workspace .finance-work-items{min-height:146px;overflow:visible}.finance-compact-workspace .finance-work-item{padding:0;border:0}.finance-compact-workspace .finance-work-item+.finance-work-item{border-top:1px solid #ffffff10}
.finance-compact-workspace .finance-ops-row{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:13px 0;min-height:72px;background:transparent;border:0;border-radius:0;color:#fff}
.finance-ops-row .finance-work-icon{width:32px;height:32px;flex-shrink:0;border-radius:10px}.finance-ops-row-copy{flex:1;min-width:0;display:grid;gap:5px}.finance-ops-row-copy>strong{font-size:15px;line-height:1.4;font-weight:500;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.finance-ops-row-copy>span{font-size:13px;line-height:1.4;color:#e0e0e9}.finance-ops-row>svg{color:#eeeef5;flex-shrink:0}
.finance-ops-empty{min-height:146px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:15px 8px;text-align:center;color:#eeeef3}.finance-ops-empty>svg{color:var(--story-accent)}.finance-ops-empty p{font-size:14px;line-height:1.5}
.finance-ops-footer{display:flex;align-items:center;justify-content:space-between;gap:7px;padding-top:12px;border-top:1px solid #ffffff12;color:#dedee7;font-size:13px}.finance-ops-footer>div{display:flex;align-items:center;gap:8px;white-space:nowrap}.finance-ops-footer button{display:grid;place-items:center;min-width:32px;height:32px;border:1px solid #ffffff1e;border-radius:9px;background:#ffffff03;color:#fff}
.finance-task-dialog{width:min(560px,calc(100vw - 32px));max-height:80dvh;overflow:auto;padding:28px;border:1px solid #ffffff2a;border-radius:22px;background:#09090c;color:#fff;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;box-shadow:0 30px 100px #0009}.finance-task-dialog::backdrop{background:#000a}.finance-task-dialog header{display:flex;justify-content:space-between;align-items:center;font-size:14px;color:#e1e1e9}.finance-task-dialog header button{display:grid;place-items:center;width:40px;height:40px;color:#fff;background:#ffffff08;border:1px solid #ffffff20;border-radius:50%}.finance-task-dialog h2{font-size:27px;line-height:1.25;margin:18px 0 12px}.finance-dialog-status{display:inline-block;border:1px solid #ffffff25;border-radius:20px;padding:7px 12px;font-size:14px}.finance-task-dialog p{font-size:16px;line-height:1.6;margin:18px 0}.finance-task-dialog time{font-size:14px;color:#e1e1e9}.finance-task-actions{display:flex;gap:10px;flex-wrap:wrap;margin:24px 0}.finance-task-actions a,.finance-task-actions button{display:flex;align-items:center;gap:12px;padding:13px 16px;border:1px solid #ffffff38;border-radius:12px;background:#ffffff0b;color:#fff;text-decoration:none;font-size:15px;cursor:pointer}.finance-task-dialog details{border-top:1px solid #ffffff20;padding-top:18px;font-size:14px;color:#e5e5eb;overflow-wrap:anywhere}.finance-task-dialog summary{cursor:pointer;min-height:32px}.finance-task-dialog details p{font-size:14px}.finance-task-dialog button:focus-visible,.finance-task-dialog a:focus-visible,.finance-task-dialog summary:focus-visible{outline:2px solid #fff;outline-offset:3px}
@media(max-width:1100px){.finance-compact-workspace{padding:14px}.finance-compact-workspace .finance-workspace-heading h2{font-size:18px}.finance-ops-visual{gap:10px}.finance-ops-ring{width:64px;height:64px}.finance-ops-footer{font-size:13px}.finance-compact-workspace .finance-work-tabs button{flex-direction:column;gap:4px;min-height:48px;font-size:13px}}
@media(max-width:800px){.finance-persistent-column{align-items:start}.finance-persistent-column .finance-finn-orb{height:170px}}
@media(max-width:520px){.finance-compact-workspace{padding:18px}.finance-compact-workspace .finance-work-tabs button{flex-direction:row;min-height:44px;font-size:13px}.finance-ops-row-copy>strong{font-size:15px}.finance-ops-row-copy>span{font-size:13px}.finance-ops-footer{font-size:13px}}

/* Owner-facing task tabs with original generated glass/titanium artwork. */
.finance-compact-workspace{background:var(--finn-panel-background);border-color:#ffffff26;padding:20px;min-height:480px}
.finance-task-intro{font-size:14px;line-height:1.5;color:#eeeef4;margin:12px 0 16px!important}
.finance-compact-workspace .finance-work-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;border:0;padding:0;background:transparent;margin-top:10px;margin-bottom:12px}
.finance-compact-workspace .finance-work-tabs button{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:7px;min-height:111px;padding:9px 4px 11px;border:1px solid #ffffff1c;border-radius:13px;background:#ffffff03;color:#f3f3f8;font-size:13px;line-height:1.3}
.finance-compact-workspace .finance-work-tabs button[aria-selected=true]{color:#fff;background:#ffffff09;border-color:var(--story-accent);box-shadow:inset 0 0 0 1px #ffffff05}
.finance-task-art{display:block;flex-shrink:0;object-fit:contain}
.finance-task-tab-name{min-height:32px;display:flex;align-items:center;justify-content:center;text-align:center;font-weight:500}
.finance-task-tab-count{position:absolute;top:7px;right:7px;font-size:12px;min-width:20px;height:20px;display:grid;place-items:center;padding:1px 4px;border-radius:7px;border:1px solid #ffffff20;background:#131416;color:#fff;font-variant-numeric:tabular-nums}
.finance-compact-workspace .finance-work-tabs button[data-view-all=true]{grid-column:1/-1;display:flex;flex-direction:row;align-items:center;justify-content:center;gap:8px;min-height:37px;padding:5px 12px;border-radius:10px;background:transparent}
.finance-work-tabs button[data-view-all=true] .finance-task-tab-name{min-height:24px;font-size:14px}.finance-work-tabs button[data-view-all=true] .finance-task-tab-count{position:static;font-size:12px}
.finance-compact-workspace .finance-work-items{min-height:216px}
.finance-compact-workspace .finance-ops-row{min-height:72px;padding:13px 0}
.finance-ops-row .finance-work-icon{width:38px;height:38px;border:0;background:transparent;border-radius:0}
.finance-ops-empty{min-height:216px;gap:14px}
.finance-ops-empty .finance-task-art{margin:0 auto}
.finance-ops-footer{margin-top:8px}
@media(max-width:1100px){.finance-compact-workspace{padding:15px}.finance-compact-workspace .finance-work-tabs{gap:6px}.finance-compact-workspace .finance-work-tabs button{font-size:12px;min-height:109px}.finance-task-tab-count{right:4px;top:5px}}
@media(max-width:520px){.finance-compact-workspace{padding:20px}.finance-compact-workspace .finance-work-tabs button{font-size:13px}.finance-task-tab-count{right:7px;top:7px}}

/* Professional work tabs: flat, icon-led navigation rather than illustrated cards. */
.finance-compact-workspace{min-height:380px;padding:20px}
.finance-compact-workspace .finance-work-tabs{display:flex;align-items:stretch;gap:0;border:0;border-bottom:1px solid #ffffff22;border-radius:0;margin:18px 0 8px;padding:0;background:transparent}
.finance-compact-workspace .finance-work-tabs button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;flex:1;min-width:0;min-height:65px;padding:9px 1px 12px;border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;box-shadow:none;color:#e6e6ee;font-size:13px;line-height:1.3}
.finance-compact-workspace .finance-work-tabs button[aria-selected=true]{background:transparent;box-shadow:none;border-color:var(--story-accent);color:#fff}
.finance-compact-workspace .finance-work-tabs button[aria-selected=true]>svg{color:var(--story-accent)}
.finance-compact-workspace .finance-task-tab-name{min-height:18px;font-size:13px;font-weight:500}.finance-compact-workspace .finance-task-tab-count{position:static;min-width:0;height:auto;border:0;border-radius:0;padding:0;background:transparent;font-size:12px;color:#e0e0e9;line-height:1}
.finance-compact-workspace .finance-work-icon{border:1px solid #ffffff18;background:#ffffff04;width:34px;height:34px;border-radius:10px;color:#dfe8f6}
.finance-compact-workspace .finance-work-item[data-status=completed] .finance-work-icon{color:#80d7b5}.finance-compact-workspace .finance-work-item[data-status=attention] .finance-work-icon{color:#efbe88}.finance-compact-workspace .finance-work-item[data-status=running] .finance-work-icon{color:#99bdf0}
.finance-compact-workspace .finance-work-items{min-height:225px}.finance-compact-workspace .finance-ops-empty{min-height:225px}.finance-compact-workspace .finance-ops-row{min-height:75px}
@media(max-width:1100px){.finance-compact-workspace .finance-work-tabs button{font-size:12px;gap:7px}.finance-compact-workspace .finance-task-tab-name{font-size:12px}}
@media(max-width:520px){.finance-compact-workspace .finance-task-tab-name{font-size:13px}}

/* Task list navigation lives entirely in the status tabs. */
.finance-compact-workspace .finance-workspace-heading{min-height:28px}
.finance-review-progress{max-width:108px;flex-shrink:0;text-align:right;font-size:11px;line-height:1.3;color:#f0ca83}
.finance-compact-workspace .finance-workspace-heading h2{font-size:20px}
.finance-compact-workspace .finance-work-tabs button{flex-direction:row;flex-wrap:wrap;gap:7px;min-height:58px;padding:10px 3px;font-size:14px}
.finance-compact-workspace .finance-task-tab-name{font-size:14px}.finance-compact-workspace .finance-task-tab-count{font-size:12px;border-radius:5px;background:#ffffff08;min-width:18px;padding:2px 4px}
.finance-compact-workspace .finance-work-items{height:285px;min-height:285px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#ffffff25 transparent;overscroll-behavior:contain;scroll-padding:8px}
.finance-compact-workspace .finance-ops-row{min-height:90px;padding:16px 0}.finance-ops-row-copy>strong{-webkit-line-clamp:2;font-size:15px}.finance-ops-row-copy>span{font-size:13px;line-height:1.5}
.finance-compact-workspace .finance-ops-empty{min-height:270px}
@media(max-width:1100px){.finance-compact-workspace .finance-work-tabs button{flex-direction:column;gap:6px;min-height:65px}.finance-compact-workspace .finance-task-tab-name{font-size:13px}}

/* Shared ambient edge and actual staff portraits. */
.finance-persistent-column .finance-finn-panel,.finance-compact-workspace{position:relative;isolation:isolate;border-top-color:var(--story-accent)}
.finance-persistent-column .finance-finn-panel::before,.finance-compact-workspace::before{content:"";position:absolute;top:0;left:8%;right:8%;height:65px;border-radius:0 0 50% 50%;background:radial-gradient(ellipse at 50% 0%,color-mix(in srgb,var(--story-accent) 13%,transparent),transparent 72%);pointer-events:none;z-index:-1}
.finance-workspace-portrait{display:block;object-fit:cover;object-position:50% 35%;width:36px;height:36px;border-radius:50%;border:1px solid #ffffff35;box-shadow:0 0 14px color-mix(in srgb,var(--story-accent) 12%,transparent)}
.finance-ops-heading{gap:11px}.finance-compact-workspace .finance-workspace-heading h2{font-size:20px}
.finance-team-pictures{display:flex;align-items:center;flex-shrink:0;padding-right:3px}
.finance-team-pictures img{display:block;object-fit:cover;object-position:50% 35%;width:30px;height:30px;border-radius:50%;border:2px solid #101113;background:#191a1e}
.finance-team-pictures img+img{margin-left:-9px}.finance-dialog-team{display:flex;align-items:center;gap:12px;margin:18px 0}.finance-dialog-team p{margin:0;font-size:15px}
/* Keep the icon, label and count together at every width. */
.finance-compact-workspace .finance-work-tabs{display:flex;flex-wrap:nowrap;max-width:100%;overflow-x:auto;scrollbar-width:none;gap:0;overscroll-behavior-x:contain}
.finance-compact-workspace .finance-work-tabs::-webkit-scrollbar{display:none}
.finance-compact-workspace .finance-work-tabs button{flex:1 0 auto;display:flex;flex-direction:row;flex-wrap:nowrap;align-items:center;justify-content:center;gap:5px;min-height:49px;padding:10px 3px;white-space:nowrap}
.finance-compact-workspace .finance-work-tabs button>svg{width:15px;height:15px;flex-shrink:0}
.finance-compact-workspace .finance-task-tab-name{display:block;min-height:0;font-size:13px;line-height:20px;white-space:nowrap}
.finance-compact-workspace .finance-task-tab-count{display:inline-flex;align-items:center;justify-content:center;position:static;min-width:17px;height:19px;padding:1px 3px;margin-left:0;font-size:12px;line-height:17px;font-variant-numeric:tabular-nums;flex-shrink:0}
@media(max-width:1100px){.finance-compact-workspace .finance-work-tabs button{flex-direction:row;flex-wrap:nowrap;gap:5px;min-height:49px}.finance-compact-workspace .finance-task-tab-name{font-size:13px}}

.finance-task-preview-badge{display:inline-flex;align-items:center;justify-content:center;padding:5px 8px;border:1px solid #b4c9ff60;border-radius:7px;background:#9abaff0a;font-size:12px;font-weight:500;color:#e5edff;white-space:nowrap}
.finance-task-preview-notice{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:12px 0 0;color:#e2e7f0;font-size:12px;line-height:1.6}
.finance-task-preview-notice button{border:0;background:transparent;color:#e6edff;text-decoration:underline;text-underline-offset:3px;font-size:12px;min-height:32px;white-space:nowrap;cursor:pointer;padding:2px}
.finance-preview-link{display:flex;align-items:center;justify-content:center;gap:10px;border:1px solid #ffffff28;border-radius:10px;background:#ffffff04;color:#fff;padding:11px 14px;min-height:44px;font-size:14px;width:100%;margin-top:12px}
.finance-dialog-preview-label{border:1px solid #a4bfff55;border-radius:10px;background:#9abaff08;color:#e5edff;padding:12px 14px;font-size:14px!important;line-height:1.5}
.finance-preview-steps{padding-left:23px;margin:22px 0;color:#eeeeF5;font-size:15px;line-height:1.6}.finance-preview-steps li+li{margin-top:12px}
.finance-preview-readonly{border-top:1px solid #ffffff20;padding-top:18px;font-size:14px!important;color:#e1e4ec}

.finance-compact-workspace .finance-work-items{scrollbar-width:none;-ms-overflow-style:none}
.finance-compact-workspace .finance-work-items::-webkit-scrollbar{display:none;width:0;height:0}
.finance-compact-workspace[data-mode=preview] .finance-work-items{height:320px;min-height:320px}

.finance-face-scroll{scrollbar-width:none;-ms-overflow-style:none;overscroll-behavior:contain;overflow-anchor:none}
.finance-face-scroll::-webkit-scrollbar{display:none;width:0;height:0}
.finance-back-content{padding-bottom:4px;min-width:0}.finance-cube-scene{transition:height 350ms cubic-bezier(.22,.68,.18,1)}
@media(prefers-reduced-motion:reduce){.finance-cube-scene{transition:none}}

/* Extend the photos into the hero gap while keeping the story row baseline. */
@media (min-width: 1101px) {
  .finance-workspace-columns .finance-story-region {
    margin-top: 8px;
  }
  .finance-workspace-columns .finance-story-controls-slot {
    height: 36px;
  }
  .finance-workspace-columns .finance-story-controls {
    margin-bottom: 0;
  }
  .finance-workspace-columns .finance-story-track {
    --story-card-height: clamp(297px, calc(18.5vw + 25px), 337px);
  }
  .finance-workspace-columns .finance-story-card {
    min-height: var(--story-card-height);
    max-height: none;
    aspect-ratio: auto;
  }
  .finance-workspace-columns .finance-story-caption {
    padding: 19px 17px 21px 21px;
  }
  .finance-workspace-columns .finance-story-text p {
    line-height: 1.5;
  }
}
`;
