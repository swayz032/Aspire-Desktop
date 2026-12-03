/**
 * Living Geography (My Jobs) — map + Spatial Bubble styles (Magic Canvas V1.1).
 *
 * Bubbles are glassy-liquid <glass-surface> cards (real refraction of the live 3D map in Chromium,
 * calibrated frost elsewhere) with a burnt-orange tint, the bundled project photo and fixture facts.
 * Semantic status colours keep their meaning (never colour alone: every status is also text); burnt
 * orange is Tim/Service Hub identity — progress fill and the selected rim, not health.
 */
export const jobsMapStyles = `
.mcm { position: absolute; inset: 0; }
.mcm-host { position: absolute; inset: 0; opacity: 0; transition: opacity 480ms cubic-bezier(0.23,1,0.32,1); }
.mcm[data-mode="map"][data-steady="true"] .mcm-host { opacity: 1; }
/* Progressive Flux Loader (#14831): the map's real loading phases, centred on the stage until the map is steady. */
.mcm-loader { position: absolute; inset: 0; display: grid; place-items: center; z-index: 2; pointer-events: none; }
.mcm-host > .mcm-map { display: block; width: 100%; height: 100%; }

/* ── Spatial Bubble ─────────────────────────────────────────────── */
.mcb {
  --mcb-tone: 142,142,147;
  position: relative; display: flex; flex-direction: column; align-items: center;
  color: #f5f5f7; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-variant-numeric: tabular-nums; cursor: pointer; user-select: none;
  transition: opacity 220ms cubic-bezier(0.23,1,0.32,1), transform 260ms cubic-bezier(0.23,1,0.32,1), filter 220ms ease;
  transform-origin: 50% 100%;
}
.mcb[data-tone="good"] { --mcb-tone: 48,209,88; }
.mcb[data-tone="risk"] { --mcb-tone: 255,69,58; }
.mcb[data-tone="watch"] { --mcb-tone: 255,214,10; }
.mcb[data-tone="upcoming"] { --mcb-tone: 100,210,255; }
.mcb[data-tone="done"] { --mcb-tone: 152,152,157; }

.mcb-glass, .mcc-glass {
  display: block; width: 252px; border-radius: 18px;
  /* Smoky dark grey glass, burnt-orange hairline rim + soft top sheen (accent, not fill). */
  background: linear-gradient(180deg, rgba(58,58,62,0.38) 0%, rgba(18,18,20,0.58) 100%);
  box-shadow:
    inset 0 0 0 1px rgba(204,85,0,0.55),
    inset 0 1px 0 rgba(255,255,255,0.16),
    0 16px 36px -14px rgba(0,0,0,0.9);
  transition: box-shadow 220ms ease, width 260ms cubic-bezier(0.23,1,0.32,1);
}
.mcb-card { display: grid; grid-template-columns: 56px minmax(0,1fr); gap: 11px; align-items: center; padding: 9px 12px 9px 9px; }
.mcb-photo {
  position: relative; width: 56px; height: 56px; border-radius: 13px; overflow: hidden;
  background: linear-gradient(160deg, #2a2a2e, #141416);
  box-shadow: 0 0 0 1px rgba(255,255,255,0.10), 0 4px 10px -4px rgba(0,0,0,0.8);
}
.mcb-photo img { display: block; width: 100%; height: 100%; object-fit: cover; }
.mcb-body { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.mcb-name { font-size: 14px; font-weight: 600; line-height: 1.2; letter-spacing: -0.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px 2px rgba(0,0,0,0.55); }
.mcb-status { display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; color: #e5e5ea; white-space: nowrap; text-shadow: 0 1px 2px rgba(0,0,0,0.55); }
.mcb-status i { width: 7px; height: 7px; border-radius: 50%; flex: none; background: rgb(var(--mcb-tone)); box-shadow: 0 0 0 2.5px rgba(var(--mcb-tone),0.22); }
.mcb-bar { display: block; height: 3px; margin-top: 2px; border-radius: 2px; background: rgba(255,255,255,0.14); overflow: hidden; }
.mcb-bar b { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #cc5500, #e87836); }

/* Details unfold on hover / focus / selection only — the overview stays calm. */
.mcb-more {
  display: grid; grid-template-columns: auto minmax(0,1fr); column-gap: 8px; row-gap: 2px;
  max-height: 0; opacity: 0; overflow: hidden; margin-top: 0;
  font-size: 11px; line-height: 1.35; transition: max-height 260ms cubic-bezier(0.23,1,0.32,1), opacity 200ms ease, margin-top 260ms ease;
}
.mcb-k { color: #8e8e93; text-transform: uppercase; letter-spacing: 0.06em; font-size: 9.5px; font-weight: 600; padding-top: 1px; }
.mcb-v { color: #f5f5f7; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mcb:hover .mcb-glass, .mcb[data-state="selected"] .mcb-glass { width: 292px; }
.mcb:hover .mcb-more, .mcb[data-state="selected"] .mcb-more { max-height: 44px; opacity: 1; margin-top: 4px; }

.mcb:hover { transform: translateY(-2px); }
.mcb[data-state="selected"] { transform: scale(1.04); }
.mcb[data-state="selected"] .mcb-glass {
  box-shadow: inset 0 0 0 1.5px #e87836, inset 0 1px 0 rgba(255,255,255,0.18), 0 0 0 1px rgba(204,85,0,0.4), 0 18px 40px -14px rgba(0,0,0,0.95);
}
.mcb:hover .mcb-glass { box-shadow: inset 0 0 0 1px rgba(232,120,54,0.85), inset 0 1px 0 rgba(255,255,255,0.18), 0 18px 40px -14px rgba(0,0,0,0.95); }
.mcb[data-state="dimmed"] { opacity: 0.5; filter: saturate(0.7); }
.mcb[data-state="dimmed"]:hover { opacity: 0.9; }
.mcb[data-pulse="true"] .mcb-glass { animation: mcb-pulse 1.5s ease-in-out; }
@keyframes mcb-pulse { 0%,100% { box-shadow: inset 0 0 0 1px rgba(204,85,0,0.55), 0 16px 36px -14px rgba(0,0,0,0.9); }
  40% { box-shadow: inset 0 0 0 2px #e87836, 0 16px 36px -14px rgba(0,0,0,0.9); } }

.mcb-stem { width: 1.5px; height: 22px; background: linear-gradient(180deg, #e87836, rgba(204,85,0,0.15)); }
.mcb-ring {
  width: 12px; height: 12px; margin-top: -2px; border-radius: 50%;
  background: rgba(var(--mcb-tone),0.9); box-shadow: 0 0 0 4px rgba(var(--mcb-tone),0.25), 0 0 0 1px rgba(0,0,0,0.5);
}
.mcb[data-state="selected"] .mcb-ring { background: #e87836; box-shadow: 0 0 0 5px rgba(204,85,0,0.3), 0 0 0 1px rgba(0,0,0,0.5); }

/* Google's marker element takes focus on click; the page-wide orange :focus-visible outline would draw a
   box around card + stem. Keyboard focus is shown on the card's own rim instead. */
.mcm-host gmp-marker-interactive:focus, .mcm-host gmp-marker-interactive:focus-visible { outline: none; }
.mcm-host gmp-marker-interactive:focus-visible > .mcb .mcb-glass {
  box-shadow: inset 0 0 0 2px #e87836, inset 0 1px 0 rgba(255,255,255,0.18), 0 18px 40px -14px rgba(0,0,0,0.95);
}

/* ── Offline schematic (no map, or no anchors) ──────────────────── */
.mcm-schematic {
  position: absolute; inset: 0;
  background:
    radial-gradient(circle at 1px 1px, rgba(255,255,255,0.07) 1px, transparent 0) 0 0 / 28px 28px,
    radial-gradient(120% 90% at 50% 40%, #121214 0%, #050506 100%);
}
.mcb-flat { position: absolute; transform: translate(-50%, -100%); }
.mcb-flat:hover { transform: translate(-50%, calc(-100% - 2px)); }
.mcb-flat[data-state="selected"] { transform: translate(-50%, -100%) scale(1.04); }
.mcm-offline { position: absolute; left: 16px; bottom: 14px; color: #8e8e93; font-size: 11.5px; }

/* ── Controls ───────────────────────────────────────────────────── */
/* Top right (founder, 2026-12-01): the job's own text column starts at the top left. */
.mcm-back { position: absolute; top: 16px; right: 16px; z-index: 3; }
/* Guided composed scene (Visual Direction Kit): above the job view and lenses (2) and back button (3), below the remote (5). */
.mcm-composed { position: absolute; inset: 0; z-index: 4; border-radius: inherit; overflow: hidden; background: #1b1b1d; }
.mcm-composed-scene { position: absolute; inset: 0; }

/* Keyboard / screen-reader job list: hidden until it holds focus, then shown as a glass list. */
.mcm-list { position: absolute; left: 16px; bottom: 16px; z-index: 3; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
.mcm-list:focus-within {
  width: auto; height: auto; clip: auto; overflow: visible; padding: 8px; border-radius: 14px;
  background: rgba(10,10,12,0.82); backdrop-filter: blur(14px); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.12);
}
.mcm-list ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
.mcm-list button {
  width: 100%; text-align: left; padding: 7px 10px; border: 0; border-radius: 9px; background: transparent;
  color: #f5f5f7; font: inherit; font-size: 12.5px; cursor: pointer;
}
.mcm-list button:hover, .mcm-list button:focus-visible { background: rgba(255,255,255,0.08); outline: 2px solid #cc5500; outline-offset: -2px; }
.mcm-list button[aria-pressed="true"] { background: rgba(204,85,0,0.22); }

.mcm-empty { position: absolute; inset: 0; display: grid; place-items: center; color: #8e8e93; font-size: 13px; }

/* ── Clusters ─────────────────────────────────────────────────── */
/* Hidden/clustered state lives on the card INSIDE the marker (Google's 3D marker layer mis-renders when the
   marker element itself is hidden). */
.mcb[data-hidden="true"] { display: none; }
.mcb[data-clustered="true"] { visibility: hidden; pointer-events: none; }
/* A cluster is shown on its most urgent member's own marker: that card swaps to the cluster face. */
.mcb > .mcc-glass { display: none; width: auto; min-width: 200px; }
.mcb[data-cluster-lead="true"] > .mcb-glass { display: none; }
.mcb[data-cluster-lead="true"] > .mcc-glass { display: block; }
.mcb[data-cluster-lead="true"]:hover .mcc-glass { box-shadow: inset 0 0 0 1px rgba(232,120,54,0.85), inset 0 1px 0 rgba(255,255,255,0.18), 0 18px 40px -14px rgba(0,0,0,0.95); }
.mcm-host gmp-marker-interactive:focus-visible > .mcb .mcc-glass {
  box-shadow: inset 0 0 0 2px #e87836, inset 0 1px 0 rgba(255,255,255,0.18), 0 18px 40px -14px rgba(0,0,0,0.95);
}
.mcc-card { display: flex; align-items: center; gap: 12px; padding: 9px 14px 9px 9px; }
.mcc-stack { display: flex; }
.mcc-photo { width: 40px; height: 40px; border-radius: 11px; overflow: hidden; background: #1c1c1e; box-shadow: 0 0 0 2px #111113, 0 0 0 2.5px rgba(204,85,0,0.6); }
.mcc-photo + .mcc-photo { margin-left: -14px; }
.mcc-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
.mcc-glass .mcb-name { font-size: 15px; }

/* ── Lens morph proxies ───────────────────────────────────────── */
.mmo { position: absolute; inset: 0; z-index: 4; pointer-events: none; }
.mmo-proxy {
  position: absolute; display: flex; align-items: center; gap: 10px; padding: 6px 10px 6px 6px; overflow: hidden; border-radius: 12px;
  background: linear-gradient(180deg, rgba(58,58,62,0.5) 0%, rgba(18,18,20,0.82) 100%);
  box-shadow: inset 0 0 0 1px rgba(204,85,0,0.6), inset 0 1px 0 rgba(255,255,255,0.14), 0 14px 30px -14px rgba(0,0,0,0.9);
  color: #f5f5f7; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
.mmo-photo { flex: none; width: 34px; height: 34px; border-radius: 9px; overflow: hidden; background: #1c1c1e; }
.mmo-photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
.mmo-name { display: inline-flex; align-items: center; gap: 7px; min-width: 0; font-size: 12.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mmo-name i { flex: none; width: 7px; height: 7px; border-radius: 50%; background: rgb(var(--tone, 142,142,147)); }

@media (prefers-reduced-motion: reduce) {
  .mcb, .mcb-glass, .mcb-more, .mcm-host { transition: none; }
  .mcb[data-pulse="true"] .mcb-glass { animation: none; }
}
`;
