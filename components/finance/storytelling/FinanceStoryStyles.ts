export const FINANCE_STORY_CSS = `
.finance-story-office{--finn-panel-background:linear-gradient(145deg,#101113,#0b0c0e);--story-accent:#F5AD28;color:#fff;font-family:inherit;min-width:0;width:100%;max-width:1440px;margin-inline:auto;padding:0 0 16px}
.finance-story-office *{box-sizing:border-box}
.finance-story-office [hidden]{display:none!important}
.finance-story-office button{font:inherit;cursor:pointer}
.finance-story-office button:focus-visible,.finance-story-office a:focus-visible{outline:2px solid #fff;outline-offset:4px}
.finance-story-office h1,.finance-story-office h2,.finance-story-office h3,.finance-story-office p{margin:0}
.finance-story-office button:disabled{opacity:.4;cursor:default}
.finance-stage-row{display:grid;grid-template-columns:minmax(0,3fr) minmax(240px,1fr);gap:22px;align-items:stretch}
.finance-stage-hero{position:relative;isolation:isolate;min-height:430px;overflow:hidden;border-radius:24px;background:#192b2e;border:1px solid #ffffff24}
.finance-stage-photo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;opacity:0;transition:opacity 380ms ease;z-index:-1}
.finance-stage-photo[data-active=true]{opacity:1}
.finance-stage-copy{min-height:430px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;padding:42px 6.5%;text-shadow:0 2px 5px #000b,0 0 22px #0007}
.finance-stage-label{font-size:14px;font-weight:600;text-transform:uppercase;letter-spacing:2.2px}
.finance-stage-line{display:block;width:49px;height:4px;border-radius:4px;background:var(--story-accent);margin:17px 0 23px;transition:background 250ms}
.finance-stage-copy h1{font-family:Georgia,'Times New Roman',serif;font-size:clamp(38px,4vw,66px);font-weight:600;line-height:1.04;letter-spacing:-1.5px;max-width:650px;text-wrap:balance}
.finance-stage-copy>p{font-size:clamp(17px,1.5vw,22px);line-height:1.5;max-width:500px;margin-top:19px;text-wrap:pretty}
.finance-stage-copy .finance-stage-refresh p{font-size:clamp(18px,1.5vw,22px);line-height:1.5;max-width:490px;margin-top:19px;text-wrap:pretty}
.finance-stage-pills{display:flex;gap:10px;flex-wrap:wrap;margin-top:35px;text-shadow:none;position:relative}
.finance-stage-pill{position:relative;isolation:isolate;border:1px solid #ffffff60;border-radius:28px;padding:13px 23px;min-height:48px;background:#131a1f88;color:#fff;white-space:nowrap;font-size:16px;transition:color 240ms,border-color 240ms,background 240ms}
.finance-stage-pill[aria-pressed=true]{background:var(--story-accent);color:#101216;border-color:var(--story-accent);text-shadow:none;font-weight:600}
.finance-stage-pill:hover:not([aria-pressed=true]){background:#1a2025c2}
.finance-stage-refresh{animation:finance-chapter-in 280ms ease both}
.finance-finn-panel{isolation:isolate;min-width:0;min-height:470px;border:1px solid #ffffff26;border-radius:24px;padding:18px;display:grid;grid-template-rows:minmax(0,1fr) auto;gap:12px;background:var(--finn-panel-background);transition:border-color 280ms;overflow:hidden}
.finance-finn-panel[data-context]{border-top-color:var(--story-accent)}
.finance-finn-identity{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;min-height:0;text-align:center}
.finance-finn-orb{position:relative;flex:0 0 auto;aspect-ratio:1.1;min-height:0;width:100%;border-radius:0;overflow:hidden;background:transparent;mix-blend-mode:screen}
.finance-finn-orb video{position:absolute;width:100%;height:100%;inset:0;object-fit:cover;display:block}
.finance-finn-identity h2{font-size:27px;line-height:1.2;font-weight:500}
.finance-finn-identity p{font-size:14px;color:#d1d1d6;margin-top:5px}
.finance-finn-actions{display:grid;gap:8px}
.finance-finn-actions button{display:flex;align-items:center;gap:11px;text-align:left;min-height:46px;padding:11px 13px;border:1px solid #ffffff0d;border-radius:12px;background:#ffffff09;color:#fff;font-size:15px;transition:background 200ms}
.finance-finn-actions button:hover{background:#ffffff14}
.finance-finn-actions svg{color:var(--story-accent);flex-shrink:0;transition:color 240ms}
.finance-finn-note{font-size:13px;line-height:1.45;color:#d1d1d6}
.finance-story-region{margin-top:22px;min-width:0}
.finance-story-controls-slot{height:47px;min-width:0}
.finance-story-track::-webkit-scrollbar{display:none;width:0;height:0}
.finance-story-controls{display:flex;align-items:center;justify-content:flex-end;gap:9px;margin-bottom:11px;color:#d1d1d6;font-size:14px}
.finance-story-controls button{width:36px;height:36px;display:grid;place-items:center;border:1px solid #ffffff40;border-radius:50%;background:#17181b;color:#fff}
.finance-story-track{display:flex;gap:20px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;-ms-overflow-style:none;padding:3px 2px 10px;scroll-behavior:smooth;overscroll-behavior-x:contain}
.finance-story-card{position:relative;isolation:isolate;display:flex;align-items:flex-start;flex-direction:column;justify-content:flex-end;flex:0 0 calc((100% - 40px)/3);min-width:0;min-height:228px;aspect-ratio:1.85;border:1px solid #ffffff38;border-radius:20px;overflow:hidden;padding:24px 24px;text-align:left;color:#fff;background:#1b262a;scroll-snap-align:start;transition:border-color 200ms,box-shadow 220ms}
.finance-story-card[data-stage=future]{flex-basis:calc((100% - 20px)/2);aspect-ratio:2.4}
.finance-story-card:hover{border-color:var(--story-accent);box-shadow:0 8px 24px #0003}
.finance-story-card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1;transition:transform 350ms ease}
.finance-story-card:hover img{transform:scale(1.035)}
.finance-story-card h3{font-family:Georgia,'Times New Roman',serif;font-size:clamp(23px,2vw,32px);font-weight:600;line-height:1.15;letter-spacing:-.5px;text-shadow:0 2px 4px #000e,0 0 17px #000b;max-width:calc(100% - 25px);text-wrap:balance}
.finance-story-card p{font-size:16px;line-height:1.45;margin-top:10px;max-width:calc(100% - 52px);text-shadow:0 1px 4px #000,0 0 14px #000}
.finance-story-arrow{position:absolute;right:20px;bottom:23px;width:42px;height:42px;border:1.5px solid var(--story-accent);border-radius:50%;display:grid;place-items:center;color:#fff;background:#11161a38;transition:transform 220ms}
.finance-story-card:hover .finance-story-arrow{transform:translateX(3px)}
.finance-story-detail{border:1px solid #ffffff2b;border-radius:20px;background:#111214;padding:28px;animation:finance-chapter-in 250ms ease}
.finance-story-detail h2{font-family:Georgia,'Times New Roman',serif;font-size:32px;line-height:1.2;margin:22px 0 12px}
.finance-story-detail p{font-size:17px;line-height:1.6;color:#e7e7ec;max-width:850px}
.finance-detail-steps{display:flex;gap:8px;flex-wrap:wrap;margin:22px 0}
.finance-detail-button,.finance-detail-steps button{padding:11px 17px;min-height:44px;border:1px solid #5b5c65;border-radius:24px;background:transparent;color:#fff;font-size:15px}
.finance-detail-steps button[aria-current=step],.finance-detail-button.primary{background:var(--story-accent);border-color:var(--story-accent);color:#111;font-weight:600}
.finance-fact-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:20px;margin:22px 0}
.finance-fact-list dt{color:#d1d1d6;font-size:15px}
.finance-fact-list dd{font-size:26px;margin:6px 0;font-variant-numeric:tabular-nums}
.finance-fact-source{display:block;color:#d1d1d6;font-size:13px;line-height:1.5}
.finance-detail-notes{display:grid;gap:12px;margin:20px 0}
.finance-detail-notes p{font-size:15px;color:#d1d1d6}
.finance-detail-options{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.finance-detail-option{padding:20px;border:1px solid #48494f;border-radius:14px;background:#1a1b1e;text-align:left;color:#fff}
.finance-detail-option strong{display:block;font-size:18px;font-weight:500;margin-bottom:8px}
.finance-detail-option span{font-size:15px;line-height:1.5;color:#d1d1d6}
.finance-review-actions{display:flex;gap:12px;flex-wrap:wrap;margin-top:23px}
.finance-data-notice{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin:0 0 18px;color:#d1d1d6;font-size:14px;line-height:1.5}
.finance-data-notice button{border:1px solid #56575e;border-radius:18px;background:transparent;color:#fff;padding:7px 13px;min-height:36px}
.finance-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@keyframes finance-chapter-in{from{opacity:.3;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
@media(min-width:1600px){.finance-stage-hero,.finance-stage-copy{min-height:470px}.finance-story-card{max-height:300px}}
@media(max-width:1100px){.finance-stage-row{grid-template-columns:minmax(0,2.8fr) minmax(230px,1fr);gap:16px}.finance-stage-copy{padding:32px 5%}.finance-stage-copy h1{font-size:44px}.finance-stage-pill{padding:12px 17px;font-size:15px}.finance-finn-panel{padding:18px 16px}.finance-finn-orb{width:100%}.finance-finn-identity h2{font-size:27px}.finance-story-card{padding:20px;min-height:220px;aspect-ratio:1.6}.finance-story-card p{font-size:15px}}
@media(max-width:800px){.finance-stage-row{grid-template-columns:1fr}.finance-stage-hero,.finance-stage-copy{min-height:390px}.finance-finn-panel{min-height:380px;display:grid;grid-template-columns:minmax(0,1fr) minmax(180px,1fr);grid-template-rows:1fr;gap:20px}.finance-finn-identity{height:auto}.finance-finn-actions{align-self:center}.finance-finn-note{grid-column:1/-1}.finance-story-card{flex-basis:calc((100% - 20px)/2)}.finance-story-card[data-stage=future]{aspect-ratio:1.5}.finance-story-track{gap:16px}}
@media(max-width:520px){.finance-stage-copy{padding:30px 23px;min-height:430px}.finance-stage-copy h1{font-size:40px;letter-spacing:-.8px}.finance-stage-copy>p{font-size:18px}.finance-stage-pills{gap:7px;margin-top:28px}.finance-stage-pill{font-size:14px;padding:11px 13px}.finance-stage-label{font-size:13px}.finance-stage-hero{border-radius:20px}.finance-finn-panel{display:grid;grid-template-columns:1fr;grid-template-rows:auto auto;padding:21px}.finance-finn-identity{height:auto}.finance-finn-actions{display:grid;grid-template-columns:1fr}.finance-story-card,.finance-story-card[data-stage=future]{flex-basis:88%;min-height:225px;aspect-ratio:1.5;padding:22px}.finance-story-card h3{font-size:27px}.finance-story-detail{padding:22px}.finance-detail-options{grid-template-columns:1fr}.finance-story-detail h2{font-size:29px}.finance-story-arrow{width:38px;height:38px;right:16px}.finance-story-card p{font-size:16px}}
@media(prefers-reduced-motion:reduce){.finance-story-office *{animation:none!important;transition:none!important;scroll-behavior:auto!important}.finance-story-card:hover img,.finance-story-card:hover .finance-story-arrow{transform:none}}

/* Keep the photographs sharp outside the surfaces that hold text and controls. */
.finance-stage-hero::before {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(90deg, color-mix(in srgb, var(--story-accent) 16%, #0e1019) 0%, #17131a91 40%, transparent 76%);
  opacity: .83;
  backdrop-filter: blur(5px); -webkit-backdrop-filter: blur(5px);
  mask-image: linear-gradient(90deg, #000 25%, #000c 42%, transparent 76%);
}
.finance-stage-copy { position: relative; }
.finance-stage-pills {
  gap: 4px; padding: 5px; border: 1px solid #ffffff4a; border-radius: 28px;
  background: linear-gradient(150deg, #ffffff27, #16131680 75%);
  box-shadow: inset 0 1px 0 #ffffff35, 0 8px 22px #0005;
  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
}
.finance-stage-pills .finance-stage-pill {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 42px; padding: 10px 15px; border: 1px solid transparent;
  background: transparent; color: #fff;
}
.finance-stage-pills .finance-stage-pill[aria-pressed=true] {
  color: #151015; border-color: color-mix(in srgb, var(--story-accent), white 40%);
  background: linear-gradient(150deg, color-mix(in srgb, var(--story-accent), white 28%), var(--story-accent) 70%);
  box-shadow: inset 0 1px 0 #fff9, 0 2px 13px color-mix(in srgb, var(--story-accent) 28%, transparent);
}
.finance-stage-pills .finance-stage-pill:hover:not([aria-pressed=true]) { background: #ffffff22; }
.finance-story-office .finance-story-card[data-story] {
  padding: 0;
  border-color: color-mix(in srgb, var(--story-accent) 45%, #ffffff38);
}
.finance-story-caption {
  position: relative; width: 100%; display: grid; align-items: end; gap: 10px;
  grid-template-columns: minmax(0, 1fr) auto; padding: 14px 15px 16px 19px;
}
.finance-story-caption::before {
  content: ""; position: absolute; z-index: -1; inset: -30px 0 0;
  background: linear-gradient(180deg, transparent, color-mix(in srgb, var(--story-accent) 30%, #120e16d9) 46%, color-mix(in srgb, var(--story-accent) 24%, #0e0c1399));
  backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
  mask-image: linear-gradient(180deg, transparent, #000 43%);
}
.finance-story-card .finance-story-text h3,
.finance-story-card .finance-story-text p { max-width: none; text-wrap: pretty; }
.finance-story-card .finance-story-text p { margin-top: 6px; }
.finance-story-office .finance-story-arrow,
.finance-story-office .finance-story-controls button {
  position: static; display: grid; place-items: center;
  border: 1px solid color-mix(in srgb, var(--button-accent), white 36%);
  background: radial-gradient(ellipse at 25% 14%, #ffffff48, transparent 68%),
    color-mix(in srgb, var(--button-accent) 28%, #181218bd);
  color: #fff;
  box-shadow: inset 0 1px 0 #ffffff4d, 0 0 12px color-mix(in srgb, var(--button-accent) 24%, transparent);
}
.finance-story-office .finance-story-caption .finance-story-arrow { --button-accent: var(--story-accent); width: 42px; height: 42px; }
.finance-story-office .finance-story-controls button { --button-accent: var(--story-accent); }
.finance-story-office .finance-story-controls button:hover:not(:disabled) {
  background: color-mix(in srgb, var(--story-accent) 37%, #1a1523);
}
@media (max-width: 520px) {
  .finance-stage-hero::before { mask-image: linear-gradient(90deg, #000 40%, transparent 100%); }
  .finance-stage-pills { border-radius: 22px; gap: 3px; }
  .finance-stage-pills .finance-stage-pill { padding: 9px 10px; gap: 5px; }
  .finance-stage-pill svg { width: 14px; height: 14px; }
  .finance-story-office .finance-story-caption .finance-story-arrow { width: 38px; height: 38px; }
}
`;
