export const FINANCE_METRICS_CSS = `
.finance-metrics-board{--board-blue:#8cb5ff;--board-violet:#b59af6;--board-amber:#eda969;--board-green:#78d9b4;color:#f7f8fc;padding:0 1px 4px;min-width:0;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
.finance-board-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;margin:0 0 25px}
.finance-board-heading h2{font-size:clamp(30px,3vw,42px);font-weight:550;line-height:1.18;letter-spacing:-1.1px;margin:0 0 9px!important}
.finance-board-heading p{font-size:16px;line-height:1.6;color:#ebedf4;max-width:630px}
.finance-board-period{display:inline-flex;gap:8px;align-items:center;flex-shrink:0;padding:10px 13px;border:1px solid #ffffff24;border-radius:24px;background:#ffffff04;font-size:13px;color:#f2f4f9;margin-top:4px}
.finance-board-card{position:relative;isolation:isolate;border:1px solid #ffffff20;border-radius:18px;background:linear-gradient(150deg,#141518,#08090b);min-width:0;overflow:hidden}
.finance-board-card::before{content:"";position:absolute;inset:0;background-image:url('/finance-metrics/surface-1280.webp');background-size:cover;background-position:center;opacity:.26;z-index:-1;pointer-events:none}
.finance-metrics-board .finance-primary-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin:0 0 18px}
.finance-metrics-board .finance-primary-metrics article{padding:21px 18px 18px;border-radius:15px;display:grid;align-content:start;gap:15px;min-height:153px}
.finance-board-metric-label{display:flex;align-items:center;gap:8px;min-height:39px;font-size:14px;line-height:1.4;color:#f0f2f7}.finance-board-metric-label svg{color:#d7deec;flex-shrink:0}
.finance-metrics-board .finance-primary-metrics strong{font-size:clamp(28px,2.5vw,36px);line-height:1.05;letter-spacing:-.8px;font-weight:500;overflow-wrap:normal;white-space:nowrap;font-variant-numeric:tabular-nums}
.finance-metrics-board .finance-primary-metrics small{font-size:12px;line-height:1.5;color:#dde2ec;min-height:18px}
.finance-board-chart-grid{display:grid;grid-template-columns:minmax(0,1.85fr) minmax(275px,1fr);gap:18px;margin-bottom:18px;align-items:stretch}
.finance-board-chart{padding:24px 22px 19px}.finance-chart-card-header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.finance-metrics-board h3{font-size:19px;line-height:1.35;font-weight:500;letter-spacing:-.25px;margin:0!important;color:#f7f8fc}
.finance-chart-card-header p{font-size:13px;line-height:1.5;color:#e1e5ee;margin-top:5px!important}
.finance-range-pills{display:flex;flex-shrink:0;gap:3px;padding:3px;border:1px solid #ffffff20;border-radius:20px;background:#ffffff04}
.finance-range-pills button{padding:6px 9px;min-height:31px;border:0;border-radius:18px;background:transparent;color:#fff;font-size:12px}
.finance-range-pills [aria-pressed=true]{background:#f2f3f7;color:#111216}
.finance-chart-headline{display:flex;align-items:baseline;gap:13px;flex-wrap:wrap;margin:22px 0 9px}
.finance-chart-headline strong{font-size:35px;font-weight:500;line-height:1.1;letter-spacing:-.7px;font-variant-numeric:tabular-nums}.finance-chart-headline>span{font-size:13px;color:#e4e8f1}.finance-chart-headline small{font-size:12px;color:#d2ddf3;border:1px solid #ffffff1a;border-radius:12px;padding:3px 8px}
.finance-board-chart-viewport{overflow-x:auto;scrollbar-width:none;overscroll-behavior-x:contain}.finance-board-chart-viewport::-webkit-scrollbar{display:none}
.finance-board-chart-svg{display:block;width:100%;min-width:510px;height:auto;overflow:visible;margin-top:12px}.finance-board-chart-svg text{font-family:inherit;font-size:15px}.finance-board-chart-svg [role=button]{cursor:pointer;outline:none}.finance-board-chart-svg [role=button]:focus-visible{filter:brightness(1.25)}
.finance-chart-legend{display:flex;align-items:center;gap:15px;flex-wrap:wrap;margin-top:13px;min-height:30px}
.finance-chart-legend button{display:flex;align-items:center;gap:7px;padding:5px 0;border:0;background:transparent;color:#f2f3f8;font-size:13px;min-height:30px}
.finance-chart-legend button[aria-pressed=false]{opacity:.55;text-decoration:line-through}.finance-chart-legend i{width:7px;height:7px;border-radius:50%;flex-shrink:0}.finance-chart-legend>span{font-size:13px;color:#dfe4ee}
.finance-board-breakdown{padding:23px 21px 20px}.finance-board-breakdown .finance-chart-card-header{align-items:center;min-height:54px}.finance-chart-card-header img{object-fit:contain;flex-shrink:0}
.finance-board-donut{max-width:213px;margin:12px auto 8px}.finance-board-donut svg{display:block;width:100%;height:auto}.finance-board-donut text{font-family:inherit;font-variant-numeric:tabular-nums}
.finance-donut-legend{display:grid;gap:2px}.finance-donut-legend button{display:grid;grid-template-columns:7px minmax(0,1fr) auto;gap:8px;align-items:center;padding:9px 0;border:0;border-bottom:1px solid #ffffff0b;background:transparent;text-align:left;color:#eff2f8;font-size:13px;min-height:36px}.finance-donut-legend button:last-child{border-bottom:0}.finance-donut-legend button[aria-pressed=true]{color:#fff}.finance-donut-legend i{width:6px;height:6px;border-radius:50%}.finance-donut-legend strong{font-size:14px;font-weight:500;font-variant-numeric:tabular-nums}
.finance-board-bottom-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);gap:18px;align-items:start;margin-bottom:18px}
.finance-board-finn-take{padding:22px}.finance-board-finn-take>header{display:flex;align-items:center;gap:11px;margin-bottom:16px}.finance-board-finn-take>header img{width:34px;height:34px;object-fit:cover;border-radius:50%;border:1px solid #ffffff35}
.finance-metrics-board .finance-board-finn-take>p{font-size:16px;line-height:1.7;color:#f0f2f8}
.finance-board-next-link{display:flex;align-items:center;gap:11px;color:#eaf0ff;font-size:14px;background:transparent;border:0;padding:0;min-height:40px;margin-top:14px}
.finance-board-sources{border-top:1px solid #ffffff17;margin-top:12px;padding-top:12px;font-size:13px;color:#dfe6f2;line-height:1.6}.finance-board-sources summary{cursor:pointer;min-height:28px}.finance-board-sources p,.finance-board-sources li{font-size:13px;line-height:1.6;color:#e3e8f2}.finance-board-sources ul{padding-left:18px;margin:10px 0 0}
.finance-board-items{padding:16px 20px}.finance-board-items .finance-chart-card-header{align-items:center;margin-bottom:7px}
.finance-board-item+.finance-board-item{border-top:1px solid #ffffff12}.finance-board-item>button{display:grid;grid-template-columns:29px minmax(0,1fr) auto;gap:10px;align-items:center;width:100%;padding:14px 0;border:0;border-radius:0;background:transparent;color:#f7f8fb;text-align:left;min-height:73px}
.finance-board-item-icon{width:27px;height:27px;border:1px solid #ffffff20;background:#ffffff03;border-radius:9px;display:grid;place-items:center;color:#9dc2ff}.finance-board-item-icon.ready{color:#91d9bb}.finance-board-item-icon.review{color:#e4b87e}
.finance-board-item strong{display:block;font-size:14px;line-height:1.4;font-weight:500}.finance-board-item small{display:block;font-size:12px;line-height:1.5;color:#dbe1ed;margin-top:4px}.finance-board-item b{font-size:16px;font-weight:500;white-space:nowrap;font-variant-numeric:tabular-nums}
.finance-board-item>p{font-size:13px;line-height:1.6;color:#e4e9f1;padding:0 0 13px 39px}
.finance-board-planning{padding:22px;margin-bottom:18px}.finance-board-small-tag{border:1px solid #ffffff25;border-radius:20px;padding:6px 10px;font-size:12px;color:#e4eafa}.finance-board-planning .finance-plan-inputs{margin:15px 0}.finance-board-planning .finance-plan label{font-size:14px}.finance-board-planning .finance-plan input{font-size:22px;background:#080a0d;border-color:#ffffff2b}.finance-board-planning .finance-plan p{font-size:14px;line-height:1.6}
.finance-board-actions{border:1px solid #ffffff20;border-radius:15px;background:#0b0d10;overflow:hidden;margin-top:6px}.finance-board-actions>summary{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:18px 21px;min-height:58px;list-style:none;cursor:pointer;font-size:16px;color:#f3f5fa}.finance-board-actions>summary::-webkit-details-marker{display:none}.finance-board-actions[open]>summary{border-bottom:1px solid #ffffff1b}.finance-board-actions[open]>summary svg{transform:rotate(180deg)}
.finance-board-actions .finance-story-detail{padding:22px;border:0!important;background:transparent!important;border-radius:0!important}.finance-board-actions .finance-story-detail h2{font-family:inherit;font-size:22px!important;margin:0 0 14px!important}.finance-board-actions .finance-story-detail p{font-size:15px;line-height:1.6}.finance-board-actions .finance-detail-steps{margin:14px 0}.finance-board-actions .finance-detail-notes{margin:13px 0}
.finance-board-connection{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:20px;padding:15px 17px;border:1px solid #ffffff23;border-radius:13px;background:#ffffff03;font-size:14px;line-height:1.5}.finance-board-connection>div{display:flex;gap:8px;flex-wrap:wrap}.finance-board-connection button{display:inline-flex;align-items:center;gap:7px;min-height:36px;padding:8px 10px;border:1px solid #ffffff2b;border-radius:9px;background:#ffffff03;color:#fff;font-size:13px}.finance-board-connection .finance-board-preview-action{border-color:#b4ccff6b;color:#e8efff}
.finance-board-chart-placeholder{height:255px;position:relative;margin-top:12px;isolation:isolate;display:flex;align-items:center;justify-content:center;overflow:hidden;border-bottom:1px solid #ffffff1b}
.finance-board-chart-placeholder>div{position:absolute;inset:20px 10px 0 40px;display:flex;align-items:flex-end;gap:10px;opacity:.35;z-index:-1}.finance-board-chart-placeholder i{flex:1;border:1px solid #ffffff20;border-radius:9px 9px 0 0;background:repeating-linear-gradient(135deg,transparent 0 4px,#ffffff06 4px 5px)}.finance-board-chart-placeholder>span{font-size:14px;padding:12px 16px;background:#0d1015f2;border:1px solid #ffffff25;border-radius:11px;color:#e6ecf6;text-align:center;max-width:90%}
.finance-board-empty-breakdown{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:25px;min-height:300px;text-align:center}.finance-board-empty-breakdown>div{width:160px;height:160px;border:17px solid #ffffff0d;border-radius:50%;outline:1px solid #ffffff0d}.finance-board-empty-breakdown p{font-size:14px;color:#dde5f0}
.finance-board-items-placeholder{min-height:170px;display:flex;align-items:center;justify-content:center;gap:15px;font-size:14px;color:#dee6f2}.finance-board-items-placeholder svg{color:#a7b5cc}
.finance-board-day-tabs{display:flex;gap:6px;margin-top:15px;overflow-x:auto;scrollbar-width:none}.finance-board-day-tabs button{flex:1;min-width:40px;padding:8px 5px;min-height:36px;border:1px solid #ffffff20;border-radius:9px;background:transparent;color:#fff;font-size:13px}.finance-board-day-tabs [aria-pressed=true]{border-color:#9fc3ff;background:#8bb4ff12}
@media(max-width:1100px){.finance-board-chart-grid{grid-template-columns:minmax(0,1fr)}.finance-board-breakdown{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:22px;align-items:center}.finance-board-breakdown>.finance-chart-card-header{grid-column:1/-1}.finance-board-donut{width:180px;margin:0 auto}.finance-metrics-board .finance-primary-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.finance-metrics-board .finance-primary-metrics article{min-height:140px;padding:18px}.finance-board-bottom-grid{grid-template-columns:1fr}.finance-board-heading h2{font-size:34px}.finance-board-period{font-size:12px;padding:8px 10px}}
@media(max-width:800px){.finance-board-heading{gap:12px}.finance-board-heading p{font-size:15px}.finance-board-chart{padding:20px 17px}.finance-board-bottom-grid{grid-template-columns:minmax(0,1fr) minmax(0,1.3fr)}.finance-board-breakdown{display:block}.finance-board-donut{width:auto}.finance-board-chart-grid{grid-template-columns:minmax(0,1.7fr) minmax(240px,1fr)}.finance-metrics-board .finance-primary-metrics{grid-template-columns:repeat(4,minmax(0,1fr))}.finance-metrics-board .finance-primary-metrics article{padding:16px 13px}.finance-metrics-board .finance-primary-metrics strong{font-size:28px}}
@media(max-width:620px){.finance-board-heading{flex-direction:column;gap:7px;margin-bottom:20px}.finance-board-heading h2{font-size:32px}.finance-board-period{padding:7px 10px}.finance-board-chart-grid,.finance-board-bottom-grid{grid-template-columns:1fr}.finance-metrics-board .finance-primary-metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.finance-metrics-board .finance-primary-metrics article{padding:17px 14px;min-height:146px}.finance-metrics-board .finance-primary-metrics strong{font-size:29px}.finance-board-metric-label{font-size:13px;gap:6px}.finance-metrics-board h3{font-size:19px}.finance-board-heading p{font-size:16px}.finance-chart-headline strong{font-size:32px}.finance-board-chart-svg{min-width:510px}.finance-board-item>button{grid-template-columns:27px minmax(0,1fr) auto;gap:8px}.finance-board-item b{font-size:14px}.finance-board-items{padding:17px}.finance-board-finn-take{padding:20px}.finance-board-actions .finance-detail-option{padding:16px}}
@media(prefers-reduced-motion:reduce){.finance-metrics-board *{scroll-behavior:auto!important;transition:none!important}}

.finance-board-bottom-grid{grid-template-columns:1fr}
.finance-board-header-controls{display:flex;align-items:flex-start;gap:8px;flex-shrink:0}
.finance-board-source-menu{position:relative;margin-top:4px;z-index:4}
.finance-board-source-menu>summary{display:flex;align-items:center;gap:7px;list-style:none;cursor:pointer;padding:10px 12px;min-height:38px;border:1px solid #ffffff24;border-radius:24px;color:#edf2fa;background:#ffffff04;font-size:13px}
.finance-board-source-menu>summary::-webkit-details-marker{display:none}
.finance-board-source-menu>div{position:absolute;right:0;top:calc(100% + 10px);width:min(360px,70vw);padding:18px;border:1px solid #ffffff30;border-radius:14px;background:#101218;box-shadow:0 12px 35px #0008}
.finance-board-source-menu p,.finance-board-source-menu li{font-size:13px;line-height:1.6;color:#eef1f7}.finance-board-source-menu ul{margin:12px 0 0;padding-left:18px}
.finance-board-items .finance-chart-card-header{min-height:43px}
@media(max-width:800px){.finance-board-bottom-grid{grid-template-columns:1fr}}
@media(max-width:620px){.finance-board-header-controls{align-self:flex-start}.finance-board-source-menu>div{left:0;right:auto}}

/* Dimensional chart geometry with a restrained graphite glass material. */
.finance-board-card{background:linear-gradient(145deg,#1e2229c9,#0a0c10eb);border-color:#ffffff25;box-shadow:inset 0 1px 0 #ffffff15,inset 1px 0 0 #ffffff06,0 12px 28px #0004;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
.finance-board-card::before{opacity:.32}
.finance-board-card::after{content:"";position:absolute;inset:0;background:linear-gradient(155deg,#ffffff06 0%,#ffffff01 32%,transparent 52%);pointer-events:none;z-index:-1;border-radius:inherit}
.finance-metrics-board .finance-primary-metrics article{transition:transform 220ms ease,border-color 220ms ease;box-shadow:inset 0 1px 0 #ffffff22,0 10px 22px #0005}
.finance-metrics-board .finance-primary-metrics article:hover{transform:translateY(-2px);border-color:#ffffff43}
.finance-metrics-board .finance-primary-metrics article:nth-child(1) .finance-board-metric-label svg{color:#81b6ff}
.finance-metrics-board .finance-primary-metrics article:nth-child(2) .finance-board-metric-label svg{color:#bd9aff}
.finance-metrics-board .finance-primary-metrics article:nth-child(3) .finance-board-metric-label svg{color:#7fe0bc}
.finance-metrics-board .finance-primary-metrics article:nth-child(4) .finance-board-metric-label svg{color:#ffb482}
.finance-board-chart-svg polyline{filter:drop-shadow(0 3px 3px #4786ed40)}
.finance-board-donut svg{filter:drop-shadow(0 7px 9px #0006)}
@media(prefers-reduced-motion:reduce){.finance-metrics-board .finance-primary-metrics article:hover{transform:none}}

/* Text-only return control follows each story's own photographic accent. */
.finance-return-stories{flex-shrink:0;align-self:flex-start;margin-top:3px;min-height:44px;padding:11px 22px;border-radius:24px;border:1px solid color-mix(in srgb,var(--return-accent) 62%,#ffffff25);background:linear-gradient(145deg,color-mix(in srgb,var(--return-accent) 24%,#111317),color-mix(in srgb,var(--return-accent) 12%,#0b0d10));color:#fff;font:500 14px/1.4 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:.01em;box-shadow:inset 0 1px 0 #ffffff22,0 0 24px color-mix(in srgb,var(--return-accent) 14%,transparent),0 6px 18px #0003;cursor:pointer;transition:border-color 200ms ease,box-shadow 200ms ease,background 200ms ease}
.finance-return-stories:hover{border-color:var(--return-accent);box-shadow:inset 0 1px 0 #ffffff2b,0 0 30px color-mix(in srgb,var(--return-accent) 22%,transparent),0 6px 18px #0003}
.finance-return-stories:focus-visible{outline:2px solid var(--return-accent);outline-offset:4px}
.finance-board-demo-caption{display:block;font-size:11px;line-height:1.4;color:#c8d0dc;letter-spacing:.04em;margin:-8px 0 9px}
@media(max-width:620px){.finance-board-heading{flex-wrap:wrap;gap:12px}.finance-return-stories{margin:0}}

/* Existing chart surface hosts the other story views instead of stacking cards. */
.finance-story-switcher{min-height:550px}
.finance-story-switcher-tabs{display:flex;align-items:center;gap:5px;padding:13px 16px 0;border-bottom:1px solid #ffffff15}
.finance-story-switcher-tabs button{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:43px;padding:10px 12px;border:0;border-bottom:2px solid transparent;background:transparent;color:#d7dce5;font:500 13px/1.4 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;white-space:nowrap;cursor:pointer}
.finance-story-switcher-tabs button[aria-selected=true]{color:#fff;border-bottom-color:var(--return-accent)}
.finance-story-switcher-tabs button[aria-selected=true] svg{color:var(--return-accent)}
.finance-story-switcher-tabs button:focus-visible{outline:2px solid var(--return-accent);outline-offset:-3px;border-radius:5px}
.finance-story-switcher [role=tabpanel][hidden]{display:none!important}
.finance-story-switcher [role=tabpanel]>.finance-board-card,.finance-story-switcher .finance-board-bottom-grid>.finance-board-card{border:0;border-radius:0;background:transparent;box-shadow:none;backdrop-filter:none}
.finance-story-switcher [role=tabpanel]>.finance-board-card::before,.finance-story-switcher [role=tabpanel]>.finance-board-card::after,.finance-story-switcher .finance-board-bottom-grid>.finance-board-card::before,.finance-story-switcher .finance-board-bottom-grid>.finance-board-card::after{display:none}
.finance-story-switcher .finance-board-bottom-grid{margin:0}
.finance-story-switcher .finance-board-actions{margin:0;padding:0;border:0;background:transparent}
.finance-story-switcher .finance-story-detail{border:0!important;background:transparent!important;margin:0!important}
@media(max-width:620px){.finance-story-switcher-tabs{gap:0;padding:10px 6px 0}.finance-story-switcher-tabs button{flex:1;padding:10px 7px;font-size:12px;gap:5px}.finance-story-switcher{min-height:510px}}

/* All story surfaces share Finn's material; only their accents change. */
.finance-metrics-board .finance-board-card{background:var(--finn-panel-background);border-color:#ffffff26;backdrop-filter:none;-webkit-backdrop-filter:none;box-shadow:inset 0 1px 0 #ffffff0a,0 8px 22px #0002}
.finance-metrics-board .finance-board-card::before{inset:0 8% auto;height:65px;border-radius:0 0 50% 50%;background:radial-gradient(ellipse at 50% 0%,color-mix(in srgb,var(--story-accent) 13%,transparent),transparent 72%);opacity:1}
.finance-metrics-board .finance-board-card::after{display:none}
.finance-metrics-board .finance-primary-metrics article:nth-child(n) .finance-board-metric-label svg{color:var(--story-accent)}
.finance-metrics-board .finance-primary-metrics article:hover{border-color:color-mix(in srgb,var(--story-accent) 58%,#ffffff26)}
.finance-metrics-board .finance-board-chart-svg polyline{filter:drop-shadow(0 3px 3px color-mix(in srgb,var(--story-accent) 22%,transparent))}
.finance-metrics-board .finance-board-day-tabs [aria-pressed=true]{border-color:var(--story-accent);background:color-mix(in srgb,var(--story-accent) 10%,transparent)}
.finance-metrics-board .finance-range-pills [aria-pressed=true]{background:color-mix(in srgb,var(--story-accent) 20%,#101113);border:1px solid color-mix(in srgb,var(--story-accent) 60%,transparent);color:#fff}
.finance-metrics-board .finance-board-item-icon{color:var(--story-accent);border-color:color-mix(in srgb,var(--story-accent) 30%,transparent);background:color-mix(in srgb,var(--story-accent) 7%,transparent)}
.finance-metrics-board .finance-plan input:focus-visible{outline:2px solid var(--story-accent);outline-offset:2px}
.finance-metrics-board .finance-story-switcher [role=tabpanel]>.finance-board-card,.finance-metrics-board .finance-story-switcher .finance-board-bottom-grid>.finance-board-card{background:transparent;box-shadow:none}

/* Original story hues at full strength, without translucent color fills. */
.finance-metrics-board .finance-return-stories{background:var(--return-accent);border-color:var(--return-accent);color:var(--accent-ink,#080c10);font-weight:650;box-shadow:inset 0 1px 0 #ffffff32,0 0 23px color-mix(in srgb,var(--return-accent) 24%,transparent),0 6px 18px #0003}
.finance-metrics-board .finance-return-stories:hover{background:var(--return-accent);box-shadow:inset 0 1px 0 #ffffff48,0 0 30px color-mix(in srgb,var(--return-accent) 34%,transparent),0 6px 18px #0003}
.finance-metrics-board .finance-story-switcher-tabs button[aria-selected=true]{background:var(--story-accent);border-color:var(--story-accent);color:var(--accent-ink,#080c10);border-radius:8px 8px 0 0}
.finance-metrics-board .finance-story-switcher-tabs button[aria-selected=true] svg{color:var(--accent-ink,#080c10)}
.finance-metrics-board .finance-range-pills [aria-pressed=true],.finance-metrics-board .finance-board-day-tabs [aria-pressed=true]{background:var(--story-accent);border-color:var(--story-accent);color:var(--accent-ink,#080c10);font-weight:600}
.finance-metrics-board .finance-board-item-icon{background:var(--story-accent);border-color:var(--story-accent);color:var(--accent-ink,#080c10)}
.finance-metrics-board .finance-board-chart-svg polyline{filter:none}
`;
