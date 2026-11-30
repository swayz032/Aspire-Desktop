/**
 * Service Hub Overview — web styles.
 *
 * Surfaces reuse the Front Desk black glass (frontDeskCardStyles FRONT_DESK_GLASS):
 * pure #000, a 4% white top sheen, 1px hairline at 8% white.
 * Burnt orange is Tim's accent and stays an accent: orb, live dot,
 * the liquid-glass toggle thumb, progress, and focus.
 */
export const serviceOverviewStyles = `
.svo {
  --svo-orange: #cc5500;
  --svo-ink: #f5f5f7; --svo-muted: #a1a1a6; --svo-faint: #6e6e73; --svo-sub: #d1d1d6;
  --svo-btn: #2c2c2e; --svo-btn-hover: #3a3a3c; --svo-track: #141416;
  --svo-line: rgba(255,255,255,0.07); --svo-line-strong: rgba(255,255,255,0.12);
  --svo-ease: cubic-bezier(0.23, 1, 0.32, 1);
  box-sizing: border-box; display: grid; grid-template-columns: minmax(0,1fr) clamp(340px, 21vw, 420px); gap: 16px;
  width: 100%; max-width: 1760px; margin-inline: auto; /* bring the page in slightly on wide screens */
  height: calc(100vh - 124px); min-height: 640px; color: var(--svo-ink);
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-variant-numeric: tabular-nums; text-rendering: optimizeLegibility;
}
.svo *, .svo *::before, .svo *::after { box-sizing: border-box; }
.svo h2, .svo h3, .svo p { margin: 0; }
.svo ::selection { background: rgba(204,85,0,0.45); color: #fff; }
.svo :focus-visible { outline: 2px solid var(--svo-orange); outline-offset: 2px; }

.svo-panel {
  position: relative; min-width: 0; min-height: 0; border: 1px solid var(--svo-line); border-radius: 16px;
  background: radial-gradient(120% 80% at 50% 0%, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0) 60%), linear-gradient(180deg,#050507 0%,#000 100%);
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.05), 0 18px 40px -18px rgba(0,0,0,0.9);
}

.svo-main { min-width: 0; min-height: 0; height: 100%; }
.svo-rail { width: 100%; display: flex; flex-direction: column; gap: 14px; min-height: 0; }

/* ── Rotating border light: a burnt-orange highlight travels the 1.5px rim, clipped to the panel ── */
@property --svo-bx { syntax: "<percentage>"; inherits: true; initial-value: 0%; }
@property --svo-by { syntax: "<percentage>"; inherits: true; initial-value: 0%; }
.svo-glow {
  --svo-speed: 6s;
  position: relative; flex: none; display: flex; flex-direction: column; min-height: 0; --svo-r: 24px; padding: 1.5px; border-radius: calc(var(--svo-r) + 1.5px);
  overflow: hidden; isolation: isolate; contain: paint;
}
.svo-glow-grow { flex: 1; --svo-r: 18px; }
.svo-glow-offset .svo-glow-rim { animation-delay: -3s; }
.svo-glow-rim {
  position: absolute; z-index: -3; inset: 0; pointer-events: none;
  background: rgba(255,255,255,0.15) radial-gradient(28% 28% at var(--svo-bx) var(--svo-by),
    #cc5500 0%, rgba(204,85,0,0.7) 45%, transparent 100%);
  animation: svo-rim var(--svo-speed) linear infinite;
}
.svo-glow-bg {
  position: absolute; z-index: -2; inset: 1.5px; border-radius: var(--svo-r); pointer-events: none;
  background: linear-gradient(145deg, #101113, #0b0c0e);
}
.svo-glow > .svo-panel { flex: 1; border: 0; background: transparent; box-shadow: none; }
@keyframes svo-rim {
  0% { --svo-bx: 0%; --svo-by: 0%; } 25% { --svo-bx: 100%; --svo-by: 0%; } 50% { --svo-bx: 100%; --svo-by: 100%; } 75% { --svo-bx: 0%; --svo-by: 100%; } 100% { --svo-bx: 0%; --svo-by: 0%; }
}

/* ── Tim panel ─────────────────────────────────────────── */
.svo-tim { flex: none; display: flex; flex-direction: column; padding: 18px 16px; overflow: hidden; }
.svo-tim-head { position: relative; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.svo-tim-head h2 { font-size: 27px; font-weight: 500; letter-spacing: -0.02em; line-height: 1.2; }
.svo-tim-head p { margin-top: 5px; color: #d1d1d6; font-size: 14px; }
.svo-status {
  display: inline-flex; align-items: center; gap: 7px; height: 26px; padding: 0 10px; border-radius: 999px;
  border: 1px solid #ffffff14; background: #ffffff05; color: #fff; font-size: 12px; white-space: nowrap;
}
.svo-status i { width: 7px; height: 7px; border-radius: 50%; background: var(--svo-orange); box-shadow: 0 0 0 3px rgba(204,85,0,0.18); }
.svo-orb {
  position: relative; z-index: 1; height: clamp(112px, 18vh, 172px); margin: 6px 0 10px;
  transition: height 320ms cubic-bezier(0.23,1,0.32,1);
}
.svo-orb > :is(video,img) { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; pointer-events: none; }
/* While Tim is connecting or live, the orb area grows to frame his cutout; live video replaces the blob. */
.svo-orb[data-session="true"] { height: clamp(220px, 32vh, 320px); }
.svo-orb[data-live="true"] > :is(video,img) { opacity: 0; transition: opacity 240ms ease; }
.svo-live-video {
  position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: transparent;
  opacity: 0; transition: opacity 320ms cubic-bezier(0.23,1,0.32,1);
}
.svo-live-video[data-connected="true"] { opacity: 1; }
.svo-talk { position: relative; z-index: 1; display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 8px; }
.svo-talk button {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 7px; min-height: 62px; padding: 9px 4px;
  border: 1px solid #ffffff14; border-radius: 12px; background: #ffffff05; color: #fff;
  font: inherit; font-size: 14px; font-weight: 400; line-height: 1.2; cursor: pointer;
  transition: background-color 150ms var(--svo-ease), border-color 150ms var(--svo-ease), transform 120ms var(--svo-ease);
}
.svo-talk button svg { color: var(--svo-orange); }
.svo-talk button:hover { background: #ffffff12; border-color: #ffffff38; }
.svo-talk button:active { transform: scale(0.97); }
.svo-talk-note { position: relative; z-index: 1; min-height: 16px; margin-top: 10px; text-align: center; color: var(--svo-faint); font-size: 11.5px; }

/* ── Tim workspace ─────────────────────────────────────── */
.svo-work { flex: 1; display: flex; flex-direction: column; min-height: 0; padding: 20px 0 0; overflow: hidden; }
.svo-work-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 18px; }
.svo-work-who { display: flex; align-items: center; gap: 10px; min-width: 0; }
.svo-work-who img { width: 30px; height: 30px; border-radius: 50%; object-fit: cover; box-shadow: 0 0 0 1.5px rgba(204,85,0,0.7); }
.svo-work-head h3 { font-size: 19px; font-weight: 550; letter-spacing: -0.02em; }
.svo-work-head span { color: var(--svo-faint); font-size: 11px; }

/* Burnt-orange liquid glass: glassy-liquid <glass-segmented>, themed via its CSS variables. */
.svo-seg { margin: 12px 14px 6px; }
.svo-seg glass-segmented {
  display: flex; width: 100%; border-radius: 12px;
  --glass-segmented-height: 40px; --glass-selector-padding: 4px;
  --glass-segmented-track: #ffffff06;
  --glass-segmented-backdrop: none;
  --glass-segmented-selected: #fff;
  --glass-accent: #cc5500; --glass-focus: #cc5500;
  --glass-segmented-thumb:
    linear-gradient(180deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.04) 42%, rgba(255,255,255,0) 60%),
    rgba(255,255,255,0.10);
  color: #e4e4ed; font: inherit; font-size: 13px; font-weight: 500;
  border: 1px solid #ffffff12; box-shadow: none;
}
.svo-seg glass-segmented::part(indicator) {
  backdrop-filter: blur(12px) saturate(1.6); -webkit-backdrop-filter: blur(12px) saturate(1.6);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,0.45),
    inset 0 -1px 0 rgba(255,255,255,0.08),
    inset 0 0 0 1px rgba(255,255,255,0.14),
    0 4px 12px -6px rgba(0,0,0,0.7);
}
.svo-seg glass-segment { flex: 1; }
.svo-seg-label { display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap; }
.svo-seg b {
  min-width: 18px; height: 18px; padding: 0 5px; display: inline-grid; place-items: center; border-radius: 999px;
  background: var(--svo-orange); font-size: 10.5px; font-weight: 700; color: #fff;
}

.svo-list { flex: 1; min-height: 0; overflow-y: auto; padding: 4px 8px 12px; scrollbar-width: none; -ms-overflow-style: none; overscroll-behavior: contain; }
.svo-list::-webkit-scrollbar { display: none; width: 0; height: 0; }
.svo-list { -webkit-mask-image: linear-gradient(180deg, transparent 0, #000 14px, #000 calc(100% - 18px), transparent 100%); mask-image: linear-gradient(180deg, transparent 0, #000 14px, #000 calc(100% - 18px), transparent 100%); }
.svo-list ul { list-style: none; margin: 0; padding: 0; }
.svo-task { display: grid; grid-template-columns: auto minmax(0,1fr); gap: 12px; padding: 12px 10px; border-radius: 12px; transition: background-color 150ms var(--svo-ease); }
.svo-task + .svo-task { border-top: 1px solid rgba(255,255,255,0.05); }
.svo-task:hover { background: rgba(255,255,255,0.04); }
.svo-task:hover + .svo-task, .svo-task:hover { border-top-color: transparent; }

.svo-faces { position: relative; display: flex; align-items: flex-start; width: 64px; padding-top: 1px; }
.svo-face {
  width: 28px; height: 28px; border-radius: 50%; overflow: hidden; flex: none; background: var(--svo-btn);
  box-shadow: 0 0 0 2px #000, 0 0 0 2.5px rgba(255,255,255,0.12);
}
.svo-face + .svo-face { margin-left: -8px; }
.svo-face img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 18%; display: block; transform: scale(1.22); transform-origin: 50% 25%; }
.svo-face-tim { box-shadow: 0 0 0 2px #000, 0 0 0 3px rgba(204,85,0,0.75); }
.svo-face-tim img { transform: none; object-position: 50% 30%; }

.svo-task-body { min-width: 0; }
.svo-task-title { font-size: 15px; font-weight: 550; line-height: 1.35; letter-spacing: 0; color: #fff; }
.svo-task-ctx { margin-top: 3px; color: #d1d1d6; font-size: 12.5px; line-height: 1.4; }
.svo-task-meta { display: flex; align-items: center; gap: 8px; margin-top: 9px; color: var(--svo-muted); font-size: 11.5px; white-space: nowrap; }
.svo-task-meta svg { flex: none; }
.svo-meta-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.svo-progress { flex: none; width: 46px; height: 3px; border-radius: 2px; background: rgba(255,255,255,0.08); overflow: hidden; }
.svo-progress i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--svo-orange), var(--svo-orange)); }
.svo-dot { width: 3px; height: 3px; border-radius: 50%; background: var(--svo-faint); flex: none; }
.svo-done { color: var(--svo-sub); }

.svo-ask { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 10px; }
.svo-ask > span { color: var(--svo-muted); font-size: 11.5px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.svo-ask .svo-ask-btn { flex: none; }

@media (max-width: 1023px) {
  .svo { height: auto; grid-template-columns: 1fr; }
  .svo-main { height: 62vh; min-height: 420px; }
  .svo-rail { width: 100%; }
  .svo-work { min-height: 520px; }
}
/* Narrower rail (laptops): keep Tim's three conversation labels on one line. */
@media (max-width: 1500px) {
  .svo-talk { gap: 6px; }
  .svo-talk button { font-size: 12px; padding: 8px 2px; white-space: nowrap; }
}
/* Short laptop screens: a more compact Tim panel leaves room for more workspace tasks. */
@media (max-height: 820px) {
  .svo-tim { padding: 14px 16px; }
  .svo-tim-head h2 { font-size: 22px; }
  .svo-tim-head p { font-size: 13px; margin-top: 3px; }
  .svo-orb { height: 92px; margin: 2px 0 8px; }
  .svo-orb[data-session="true"] { height: clamp(180px, 30vh, 240px); }
  .svo-talk button { min-height: 52px; gap: 5px; }
  .svo-talk-note { min-height: 0; margin-top: 6px; }
  .svo-work { padding-top: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .svo-glow, .svo-glow-rim { animation: none; }
  .svo-glow-rim { --svo-bx: 85%; --svo-by: 0%; }
  .svo-talk button { transition: none; }
}
`;
