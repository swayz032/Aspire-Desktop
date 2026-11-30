/**
 * Floating remote, project context panels, and the Schedule / Workforce lenses — web styles.
 * Same material language as the bubbles: smoky dark glass, burnt-orange hairline + selection,
 * semantic status colours with text, tabular figures, 4/8 px rhythm, no dashboard grid.
 */
export const canvasControlsStyles = `
/* ── Floating remote ─────────────────────────────────────────────── */
.mcr {
  position: absolute; left: 50%; bottom: 22px; z-index: 5; display: flex; align-items: center; gap: 10px;
  transform: translateX(-50%); transition: opacity 320ms cubic-bezier(0.23,1,0.32,1), transform 320ms cubic-bezier(0.23,1,0.32,1);
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
.mcr[data-idle="true"]:not(:hover):not(:focus-within) { opacity: 0.42; transform: translate(-50%, 6px); }
/* Smoky glass track; the selected option is the portal-card ShinyButton (sweep off). */
.mcr-track {
  display: flex; align-items: center; gap: 2px; height: 50px; padding: 0 6px; border-radius: 999px;
  background: rgba(18,18,20,0.62); backdrop-filter: blur(18px) saturate(1.4); -webkit-backdrop-filter: blur(18px) saturate(1.4);
  border: 1px solid rgba(204,85,0,0.45);
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.12), 0 18px 40px -16px rgba(0,0,0,0.9);
}
.mcr-slot { position: relative; display: inline-flex; align-items: center; justify-content: center; min-width: 112px; height: 38px; }
.mcr[data-mode="project"] .mcr-slot { min-width: 96px; }
.mcr-selected { display: inline-flex; }
.mcr-shiny { white-space: nowrap; height: 38px; }
.mcr-item {
  height: 38px; padding: 0 16px; border: 0; border-radius: 999px; background: transparent; cursor: pointer;
  color: #d1d1d6; font: inherit; font-size: 13px; font-weight: 500; white-space: nowrap;
  transition: color 150ms ease, background-color 150ms ease;
}
.mcr-item:hover { color: #fff; background: rgba(255,255,255,0.06); }
.mcr-item:focus-visible { outline: 2px solid #e87836; outline-offset: 2px; }

.mcr-voice {
  display: flex; align-items: center; gap: 8px; height: 46px; padding: 0 6px 0 14px; border-radius: 999px;
  background: rgba(18,18,20,0.72); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(204,85,0,0.55); color: #f5f5f7; font-size: 13px; white-space: nowrap;
  box-shadow: 0 18px 40px -16px rgba(0,0,0,0.9);
}
.mcr-voice i { width: 8px; height: 8px; border-radius: 50%; background: #e87836; box-shadow: 0 0 0 4px rgba(204,85,0,0.28); }
.mcr-voice[data-state="speaking"] i { animation: mcr-pulse 1.1s ease-in-out infinite; }
@keyframes mcr-pulse { 50% { box-shadow: 0 0 0 7px rgba(204,85,0,0.14); } }
.mcr-voice button {
  height: 34px; padding: 0 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.14);
  background: rgba(255,255,255,0.06); color: #fff; font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer;
}
.mcr-voice button:hover { background: rgba(255,255,255,0.12); }
.mcr-voice button:focus-visible { outline: 2px solid #e87836; outline-offset: 2px; }

/* ── Project context panels (inside the brief glass) ─────────────── */
.mpc-h { margin: 0; font-size: 16px; font-weight: 600; letter-spacing: -0.01em; }
.mpc-h span { display: block; margin-top: 3px; color: #a1a1a6; font-size: 12.5px; font-weight: 400; }
.mpc-p { margin: 4px 0 0; color: #e5e5ea; font-size: 13px; line-height: 1.45; }
.mpc-p b { color: #fff; font-weight: 600; }
.mpc-k { margin: 14px 0 6px; color: #8e8e93; font-size: 10.5px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }
.mpc-note { margin: 12px 0 0; color: #8e8e93; font-size: 11.5px; line-height: 1.45; }
.mpc-empty { margin: 0; color: #d1d1d6; font-size: 14px; line-height: 1.45; }
.mpc-rows { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 2px; }
.mpc-rows li { display: grid; grid-template-columns: auto minmax(0,1fr) auto; align-items: center; gap: 10px; padding: 7px 0; border-top: 1px solid rgba(255,255,255,0.06); font-size: 13px; }
.mpc-rows li:first-child { border-top: 0; }
.mpc-when { color: #a1a1a6; font-size: 12px; white-space: nowrap; }
.mpc-what { color: #f5f5f7; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mpc-num { color: #fff; font-weight: 600; }
.mpc-chip {
  justify-self: end; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; white-space: nowrap;
  background: rgba(142,142,147,0.16); color: #d1d1d6;
}
.mpc-chip[data-tone="good"] { background: rgba(48,209,88,0.16); color: #6ee38f; }
.mpc-chip[data-tone="risk"] { background: rgba(255,69,58,0.18); color: #ff8a80; }
.mpc-chip[data-tone="watch"] { background: rgba(255,214,10,0.16); color: #ffe066; }
.mpc-timeline { list-style: none; margin: 0; padding: 0 0 0 14px; border-left: 1px solid rgba(255,255,255,0.12); display: grid; gap: 10px; }
.mpc-timeline li { position: relative; display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 2px 10px; font-size: 13px; }
.mpc-timeline li::before { content: ""; position: absolute; left: -19px; top: 5px; width: 9px; height: 9px; border-radius: 50%; background: #8e8e93; box-shadow: 0 0 0 3px #111113; }
.mpc-timeline li[data-tone="risk"]::before { background: #ff453a; }
.mpc-timeline li[data-tone="good"]::before { background: #30d158; }
.mpc-timeline .mpc-when { grid-column: 1 / -1; }
.mpc-dep { grid-column: 1 / -1; color: #ff8a80; font-size: 12px; }
.mpc-order { padding-bottom: 4px; }
.mpc-quotes { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 8px; }
.mpc-quotes li { display: grid; grid-template-columns: minmax(0,1fr) auto; column-gap: 12px; row-gap: 1px; font-size: 13px; }
.mpc-quotes .mpc-when { grid-column: 1 / -1; }
.mpc-row-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 13.5px; }
.mpc-money { display: grid; grid-template-columns: auto auto; justify-content: space-between; row-gap: 8px; margin: 0; font-size: 13.5px; }
.mpc-money dt { color: #a1a1a6; }
.mpc-money dd { margin: 0; text-align: right; color: #f5f5f7; font-weight: 500; }
.mpc-money dd small { margin-left: 6px; color: #a1a1a6; font-size: 11.5px; font-weight: 500; }
.mpc-money dd small[data-tone="good"] { color: #6ee38f; }
.mpc-money dd small[data-tone="risk"] { color: #ff8a80; }
.mpc-money .mpc-strong { color: #fff; font-weight: 700; }
.mpc-scenario { margin-top: 14px; padding-top: 2px; border-top: 1px solid rgba(255,255,255,0.08); }
.mpc-scenario .mpc-p { line-height: 1.5; }
.mpc-scenario .mpc-k + .mpc-p { margin-top: 0; }
.mpc-files { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.mpc-files li { display: grid; grid-template-columns: auto minmax(0,1fr) auto; gap: 10px; align-items: start; }
.mpc-file-icon {
  width: 26px; height: 30px; margin-top: 1px; border-radius: 5px; background: linear-gradient(160deg, rgba(255,255,255,0.16), rgba(255,255,255,0.04));
  box-shadow: inset 0 0 0 1px rgba(255,255,255,0.14), inset 0 2px 0 rgba(204,85,0,0.6);
}
.mpc-file-body { display: grid; gap: 2px; min-width: 0; font-size: 13px; }
.mpc-file-body .mpc-p { margin: 0; color: #a1a1a6; font-size: 12px; }

/* ── Lenses: Schedule + Workforce (full stage, over the dimmed map) ─ */
.mcm[data-lens="schedule"] .mcm-host, .mcm[data-lens="workforce"] .mcm-host {
  filter: blur(10px) brightness(0.3) saturate(0.8); transition: filter 380ms cubic-bezier(0.23,1,0.32,1);
}
.mcm .mcm-host { transition: filter 380ms cubic-bezier(0.23,1,0.32,1), opacity 480ms cubic-bezier(0.23,1,0.32,1); }
.mcm[data-lens="schedule"] gmp-marker-interactive, .mcm[data-lens="workforce"] gmp-marker-interactive { visibility: hidden; }
.mcl {
  position: absolute; inset: 28px 32px 96px; z-index: 2; display: flex; flex-direction: column; gap: 18px;
  color: #f5f5f7; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; font-variant-numeric: tabular-nums;
}
.mcl-head h3 { margin: 0; font-size: 30px; font-weight: 600; letter-spacing: -0.025em; }
.mcl-head p { margin: 6px 0 0; color: #a1a1a6; font-size: 13px; }

.mcl-head p b { color: #f5f5f7; font-weight: 600; }
/* Week board: one column per day; every card lives inside exactly one day. */
.mcw-board { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(7, minmax(0,1fr)) minmax(0,1.15fr); gap: 8px; }
.mcw-col {
  display: flex; flex-direction: column; min-height: 0; border-radius: 16px; overflow: hidden;
  background: linear-gradient(180deg, rgba(58,58,62,0.28) 0%, rgba(18,18,20,0.62) 100%);
  backdrop-filter: blur(18px) saturate(1.3); -webkit-backdrop-filter: blur(18px) saturate(1.3);
  box-shadow: inset 0 0 0 1px rgba(255,255,255,0.08), inset 0 1px 0 rgba(255,255,255,0.1);
}
.mcw-col[data-weekend="true"] { background: rgba(18,18,20,0.45); }
.mcw-col[data-today="true"] { box-shadow: inset 0 0 0 1.5px rgba(232,120,54,0.85), inset 0 1px 0 rgba(255,255,255,0.12), 0 16px 34px -20px rgba(204,85,0,0.6); }
.mcw-later { background: rgba(18,18,20,0.5); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.06); }
.mcw-head { display: grid; gap: 1px; padding: 12px 12px 10px; border-bottom: 1px solid rgba(255,255,255,0.07); }
.mcw-head span { color: #8e8e93; font-size: 10.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.mcw-head b { color: #f5f5f7; font-size: 15px; font-weight: 600; letter-spacing: -0.01em; white-space: nowrap; }
.mcw-col[data-today="true"] .mcw-head span, .mcw-col[data-today="true"] .mcw-head b { color: #e87836; }
.mcw-col[data-weekend="true"] .mcw-head b { color: #a1a1a6; }
.mcw-items { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; padding: 10px 8px; overflow-y: auto; scrollbar-width: none; }
.mcw-items::-webkit-scrollbar { display: none; }
.mcw-none { color: #636366; font-size: 11.5px; padding: 4px 4px; }
.mcw-card {
  position: relative; display: grid; gap: 3px; padding: 9px 10px 9px 13px; border: 0; border-radius: 11px; text-align: left; cursor: pointer;
  background: rgba(255,255,255,0.05); color: #f5f5f7; font: inherit; overflow: hidden;
  box-shadow: inset 0 0 0 1px rgba(255,255,255,0.08);
  transition: background-color 150ms ease, box-shadow 150ms ease, transform 180ms cubic-bezier(0.23,1,0.32,1);
}
.mcw-card::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: rgba(204,85,0,0.55); }
.mcw-card:hover { background: rgba(255,255,255,0.09); transform: translateY(-1px); box-shadow: inset 0 0 0 1px rgba(232,120,54,0.55); }
.mcw-card:focus-visible { outline: 2px solid #e87836; outline-offset: 2px; }
.mcw-card[data-status="in_progress"]::before { background: linear-gradient(180deg, #e87836, #cc5500); }
.mcw-card[data-status="in_progress"] { background: rgba(204,85,0,0.16); }
.mcw-card[data-status="at_risk"]::before { background: #ff453a; }
.mcw-card[data-status="at_risk"] { background: rgba(255,69,58,0.12); box-shadow: inset 0 0 0 1px rgba(255,105,97,0.45); }
.mcw-card[data-status="needs_assignment"]::before { background: repeating-linear-gradient(180deg, #ffd60a 0 4px, rgba(255,214,10,0.35) 4px 8px); }
.mcw-card[data-kind="delivery"]::before, .mcw-card[data-kind="milestone"]::before { background: transparent; }
.mcw-card[data-kind="delivery"], .mcw-card[data-kind="milestone"] { background: transparent; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.1); padding-left: 10px; }
.mcw-date { color: #e87836; font-size: 11px; font-weight: 600; }
.mcw-job { font-size: 12.5px; font-weight: 600; line-height: 1.25; }
.mcw-task { display: flex; align-items: flex-start; gap: 6px; color: #d1d1d6; font-size: 11.5px; line-height: 1.3; }
.mcw-meta { display: flex; align-items: center; gap: 6px; color: #a1a1a6; font-size: 11px; }
.mcw-meta i { flex: none; width: 6px; height: 6px; border-radius: 50%; background: #e87836; }
.mcw-card[data-status="scheduled"] .mcw-meta i { background: rgba(232,120,54,0.6); }
.mcw-card[data-status="at_risk"] .mcw-meta { color: #ff8a80; } .mcw-card[data-status="at_risk"] .mcw-meta i { background: #ff453a; }
.mcw-card[data-status="needs_assignment"] .mcw-meta { color: #ffe066; } .mcw-card[data-status="needs_assignment"] .mcw-meta i { background: #ffd60a; }
.mcw-reason { margin-top: 2px; color: #ff8a80; font-size: 11px; font-weight: 600; }
.mcw-dot { flex: none; width: 8px; height: 8px; margin-top: 3px; border-radius: 50%; background: #e87836; box-shadow: 0 0 0 3px rgba(204,85,0,0.25); }
.mcw-diamond { flex: none; width: 8px; height: 8px; margin-top: 3px; transform: rotate(45deg); border-radius: 1px; background: #f5f5f7; }
.mcl-k-underway { background: linear-gradient(180deg, #e87836, #cc5500); }
.mcl-k-sched { background: rgba(204,85,0,0.4); }
.mcl-k-risk { background: #ff453a; }
.mcl-k-needs { background: repeating-linear-gradient(135deg, #ffd60a 0 3px, rgba(255,214,10,0.3) 3px 6px); }
.mcl-k-mark { width: 9px !important; height: 9px !important; border-radius: 50% !important; background: #e87836; }
.mcl-k-ms { width: 8px !important; height: 8px !important; transform: rotate(45deg); background: #f5f5f7; border-radius: 1px !important; }
.mcl-legend { display: flex; flex-wrap: wrap; gap: 8px 18px; margin: 0; color: #a1a1a6; font-size: 11.5px; }
.mcl-legend span { display: inline-flex; align-items: center; gap: 7px; }
.mcl-legend i { display: inline-block; width: 16px; height: 9px; border-radius: 3px; }
.mcl-k-underway { background: linear-gradient(180deg, #e87836, #cc5500); }
.mcl-k-sched { background: rgba(204,85,0,0.28); box-shadow: inset 0 0 0 1px rgba(232,120,54,0.75); }
.mcl-k-risk { background: rgba(255,69,58,0.32); box-shadow: inset 0 0 0 1.5px #ff6961; }
.mcl-k-needs { background: repeating-linear-gradient(135deg, rgba(255,214,10,0.35) 0 3px, rgba(255,214,10,0.1) 3px 6px); box-shadow: inset 0 0 0 1px rgba(255,214,10,0.75); }
.mcl-k-mark { width: 9px !important; height: 9px !important; border-radius: 50% !important; background: #e87836; }
.mcl-k-ms { width: 8px !important; height: 8px !important; transform: rotate(45deg); background: #f5f5f7; border-radius: 1px !important; }

.mcl-crews { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; align-content: start; overflow-y: auto; }
.mcl-crew {
  display: grid; gap: 14px; padding: 16px; border: 0; border-radius: 18px; text-align: left; color: inherit; font: inherit; cursor: pointer;
  background: linear-gradient(180deg, rgba(58,58,62,0.32) 0%, rgba(18,18,20,0.66) 100%);
  backdrop-filter: blur(20px) saturate(1.3); -webkit-backdrop-filter: blur(20px) saturate(1.3);
  box-shadow: inset 0 0 0 1px rgba(204,85,0,0.4), inset 0 1px 0 rgba(255,255,255,0.12), 0 24px 50px -26px rgba(0,0,0,0.9);
  transition: box-shadow 180ms ease, transform 220ms cubic-bezier(0.23,1,0.32,1);
}
.mcl-crew:hover { transform: translateY(-2px); box-shadow: inset 0 0 0 1px rgba(232,120,54,0.85), inset 0 1px 0 rgba(255,255,255,0.14), 0 28px 56px -26px rgba(0,0,0,0.95); }
.mcl-crew:focus-visible { outline: 2px solid #e87836; outline-offset: 3px; }
.mcl-crew:disabled { cursor: default; transform: none; }
.mcl-needs { box-shadow: inset 0 0 0 1px rgba(255,214,10,0.55), inset 0 1px 0 rgba(255,255,255,0.12), 0 24px 50px -26px rgba(0,0,0,0.9); }
.mcl-crew-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.mcl-crew-name { display: grid; gap: 2px; font-size: 17px; font-weight: 600; letter-spacing: -0.015em; }
.mcl-crew-name small { color: #a1a1a6; font-size: 12.5px; font-weight: 400; letter-spacing: 0; }
.mcl-people { display: inline-flex; align-items: center; gap: 3px; }
.mcl-people i { width: 7px; height: 7px; border-radius: 50%; background: rgba(232,120,54,0.85); }
.mcl-people b { margin-left: 6px; font-size: 13px; }
.mcl-job { display: grid; grid-template-columns: 52px minmax(0,1fr); gap: 11px; align-items: center; }
.mcl-thumb { width: 52px; height: 52px; border-radius: 12px; overflow: hidden; background: linear-gradient(160deg, #2a2a2e, #141416); box-shadow: 0 0 0 1px rgba(255,255,255,0.1); }
.mcl-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.mcl-job-body { display: grid; gap: 3px; min-width: 0; }
.mcl-job-name { font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mcl-job-status { display: inline-flex; align-items: center; gap: 7px; color: #d1d1d6; font-size: 12px; }
.mcl-free { color: #a1a1a6; font-size: 13px; }
.mcl-next { display: grid; gap: 2px; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.07); font-size: 13px; }
.mcl-next span { color: #8e8e93; font-size: 10.5px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }

@media (prefers-reduced-motion: reduce) {
  .mcr, .mcm .mcm-host, .mcl-crew { transition: none; }
  .mcr-voice[data-state="speaking"] i { animation: none; }
}
`;
