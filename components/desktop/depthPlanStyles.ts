import { Colors } from '@/constants/tokens';

export const depthPlanStyles = `
.depth-cockpit-slide[data-slide="plan"] {
  width: min(81vw, 1280px); height: min(74dvh, calc(100dvh - 176px), 730px);
  background: #111112; border: 1px solid #e3e8f224; border-radius: 36px;
  box-shadow: 0 32px 70px -16px #05060bd4;
}
.depth-plan-carousel { display: grid; grid-template-columns: minmax(240px, 36%) minmax(0,1fr); width: 100%; height: 100%; color: #fbfcff; }
.depth-plan-rail {
  min-height: 0; display: flex; flex-direction: column;
  align-items: flex-start; justify-content: center; padding: clamp(16px, 3vw, 42px);
  position: relative; isolation: isolate;
  background: linear-gradient(149deg, #4d4d5264, #2121254d 53%, #11111492);
  box-shadow: inset -1px 0 #f5f6ff24, inset 0 1px #ffffff21;
}
.depth-plan-rail-glass { position: absolute; inset: 0; z-index: -1; pointer-events: none; }
.depth-plan-rail-glass::after {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(151deg, #b8b8be22 0%, #55555a10 34%, #0d0d1059 100%);
}
.depth-plan-rail h2 { margin: 0; font-size: clamp(22px,2.1vw,32px); line-height: 1.1; font-weight: 660; letter-spacing: -.032em; display: flex; gap: 10px; align-items: center; }
.depth-plan-rail h2 svg { flex: none; }
.depth-plan-mode { margin: 7px 0 16px; color: #f1f6ff; font-size: 12px; font-weight: 550; }
.depth-plan-list { display: flex; flex-direction: column; align-items: stretch; width: 100%; gap: 7px; min-height: 0; overflow-y: auto; scrollbar-width: thin; }
.depth-plan-list button {
  display: flex; align-items: center; gap: 11px; flex: none; text-align: left; min-height: 47px;
  padding: 6px 13px; border-radius: 24px; border: 1px solid #eaeaf02d; background: #f9f9ff0a; color: #fff;
  transition: background .2s ease, color .2s ease, border-color .2s ease;
}
.depth-plan-list button svg { flex: none; opacity: .92; }
.depth-plan-list button > span { display: flex; min-width: 0; flex-direction: column; gap: 2px; }
.depth-plan-list button strong { font-size: clamp(12px, 1.03vw, 15px); font-weight: 600; line-height: 1.17; overflow-wrap: anywhere; }
.depth-plan-list button small { font-size: 10px; color: inherit; opacity: .86; }
.depth-plan-list button:hover { background: #ffffff26; }
.depth-plan-list button[aria-pressed="true"] { color: #fff; background: ${Colors.accent.blueDark}; border-color: ${Colors.accent.blue}; box-shadow: 0 7px 18px -10px #0754d4b3; }
.depth-plan-list button:focus-visible, .depth-plan-switch:focus-visible { outline: 2px solid #fff; outline-offset: -3px; }
.depth-cockpit-slide .depth-plan-switch { display: inline-flex; flex: none; padding: 6px 2px 2px; margin-top: 9px; background: transparent; border: 0; color: #edf5ff; font-size: 12px; text-decoration: underline; text-underline-offset: 3px; }
.depth-plan-stage {
  display: grid; position: relative; min-width: 0; min-height: 0; place-items: center; isolation: isolate; overflow: hidden;
  background: radial-gradient(110% 85% at 60% 5%, #1c1c1d, #111112 75%);
}
.depth-plan-deck { position: relative; width: min(83%, 680px); height: min(89%, 640px); }
.depth-plan-deck article {
  position: absolute; inset: 0; min-height: 0; display: grid; grid-template-rows: minmax(0,1fr) auto; overflow: hidden;
  border-radius: clamp(17px, 2vw, 28px); box-sizing: border-box; border: 1px solid #e0e9f530; background: #18191c;
  box-shadow: 0 15px 38px #0007; transform-origin: center;
}
.depth-plan-deck article[data-active="false"] { pointer-events: none; }
.depth-plan-deck article[data-active="false"] .depth-plan-visual { grid-row: 1 / -1; filter: grayscale(1) brightness(.62); }
.depth-plan-visual { min-height: 0; overflow: hidden; position: relative; background: #16181b; }
.depth-plan-visual img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: center; user-select: none; }
.depth-plan-live-visual { display: grid; width: 100%; height: 100%; place-items: center; color: #9ec7fa; background: radial-gradient(75% 110% at 46% 42%,#2b3d5a,#171e2a 76%); }
.depth-plan-brief { padding: clamp(12px, 1.55vw, 23px); min-width: 0; box-sizing: border-box; background: linear-gradient(150deg,#202125,#121316); }
.depth-plan-brief h3 { margin: 3px 0 5px; font-size: clamp(18px,2vw,29px); font-weight: 630; letter-spacing: -.027em; line-height: 1.14; }
.depth-plan-brief p { margin: 0; color: #d1d5df; font-size: clamp(12px,1.04vw,15px); line-height: 1.45; }
.depth-plan-brief .depth-plan-meta { font-size: 11px; font-weight: 630; color: #a8caff; }
.depth-cockpit-slide .depth-plan-action { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 37px; margin-top: 12px; padding: 5px 13px; border-radius: 20px; border: 1px solid #a5caff4e; background: #2867d2; color: #fff; font-size: 12px; font-weight: 630; line-height: 1.2; }
.depth-plan-action:hover { filter: brightness(1.13); }
.depth-plan-action:disabled { opacity: .7; cursor: default; }
.depth-plan-empty { text-align: center; padding: 20px; color: #bcc7d8; }
.depth-plan-review {
  position: absolute; z-index: 5; top: 50%; left: 50%; transform: translate(-50%, -50%);
  box-sizing: border-box; padding: 17px; width: min(85%,390px); background: #181b22; border: 1px solid #85a9e269;
  border-radius: 16px; box-shadow: 0 22px 85px #000b; font-size: 14px; line-height: 1.45;
}
.depth-plan-review > div { display: flex; align-items: flex-start; justify-content: space-between; gap: 9px; }
.depth-plan-review h3 { margin: 0 0 4px; font-size: 18px; line-height: 1.17; }
.depth-plan-review small { color: #a8caff; }
.depth-plan-review button[aria-label] { display: grid; place-items: center; width: 29px; height: 29px; padding: 0; flex: none; border-radius: 7px; background: #ffffff12; border: 1px solid #ffffff20; }
.depth-plan-list, .depth-plan-carousel { touch-action: pan-y; }
@media (max-height: 760px) and (min-width: 761px) {
  .depth-plan-rail { padding: 15px 24px; }
  .depth-plan-list { gap: 4px; }
  .depth-plan-list button { min-height: 40px; }
  .depth-plan-mode { margin: 6px 0 9px; }
}
@media (max-width: 760px) {
  .depth-cockpit-slide[data-slide="plan"] { width: min(92vw,560px); height: min(77dvh,calc(100dvh - 145px)); border-radius: 23px; }
  .depth-plan-carousel { display: flex; flex-direction: column; overflow: auto; }
  .depth-plan-rail { flex: none; padding: 13px 14px 10px; }
  .depth-plan-rail h2 { font-size: 21px; }
  .depth-plan-mode { margin: 5px 0 8px; }
  .depth-plan-list { flex-direction: row; min-height: 0; align-items: stretch; overflow: auto hidden; touch-action: pan-x; scrollbar-width: thin; }
  .depth-plan-list button { max-width: 178px; min-height: 38px; gap: 5px; border-radius: 13px; padding: 5px 8px; }
  .depth-plan-list button strong { font-size: 11px; }
  .depth-cockpit-slide .depth-plan-switch { margin-top: 5px; }
  .depth-plan-stage { min-height: 325px; flex: 1; }
  .depth-plan-deck { height: 91%; width: 86%; }
  .depth-plan-brief { padding: 11px; }
  .depth-plan-brief h3 { font-size: 17px; }
}
@media (prefers-reduced-motion: reduce) { .depth-plan-list button { transition: none; } }
`;
