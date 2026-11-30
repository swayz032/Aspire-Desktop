/**
 * Spatial Discovery (supplier options) — map bubbles + compare panel. Same material language:
 * smoky dark glass, burnt-orange accent for the best estimate, semantic green/red WITH words
 * ("in time" / "too late"), tabular figures.
 */
export const discoveryStyles = `
/* ── Supplier bubble (map) ─────────────────────────────────────── */
.msb { --tone: 142,142,147; display: flex; flex-direction: column; align-items: center; cursor: pointer;
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; font-variant-numeric: tabular-nums; color: #f5f5f7;
  transform-origin: 50% 100%; transition: transform 220ms cubic-bezier(0.23,1,0.32,1); }
.msb[data-tone="good"] { --tone: 48,209,88; } .msb[data-tone="risk"] { --tone: 255,69,58; }
.msb-glass { display: block; width: 214px; border-radius: 14px;
  background: linear-gradient(180deg, rgba(58,58,62,0.36) 0%, rgba(18,18,20,0.64) 100%);
  box-shadow: inset 0 0 0 1px rgba(255,255,255,0.12), inset 0 1px 0 rgba(255,255,255,0.14), 0 14px 32px -14px rgba(0,0,0,0.9);
  transition: box-shadow 200ms ease; }
.msb[data-best="true"] .msb-glass { box-shadow: inset 0 0 0 1.5px #e87836, inset 0 1px 0 rgba(255,255,255,0.18), 0 16px 36px -14px rgba(0,0,0,0.95); }
.msb[data-hover="true"] { transform: scale(1.06); }
.msb[data-hover="true"] .msb-glass { box-shadow: inset 0 0 0 2px #e87836, inset 0 1px 0 rgba(255,255,255,0.2), 0 18px 40px -14px rgba(0,0,0,0.95); }
.msb-body { display: grid; gap: 4px; padding: 9px 12px 10px; }
.msb-top { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.msb-name { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.msb-price { font-size: 13px; font-weight: 700; }
.msb-line { display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; color: #e5e5ea; white-space: nowrap; }
.msb-line i { width: 7px; height: 7px; border-radius: 50%; background: rgb(var(--tone)); box-shadow: 0 0 0 2.5px rgba(var(--tone),0.22); }
.msb-tag { justify-self: start; margin-top: 2px; padding: 1px 7px; border-radius: 999px; background: rgba(255,255,255,0.08); color: #d1d1d6; font-size: 10.5px; font-weight: 600; }
.msb-tag-best { background: rgba(204,85,0,0.3); color: #ffd2b5; }
.msb-stem { width: 1.5px; height: 18px; background: linear-gradient(180deg, rgba(var(--tone),0.9), rgba(var(--tone),0.12)); }
.msb-ring { width: 10px; height: 10px; margin-top: -2px; border-radius: 50%; background: rgba(var(--tone),0.95); box-shadow: 0 0 0 4px rgba(var(--tone),0.22), 0 0 0 1px rgba(0,0,0,0.5); }
.mcm-host gmp-marker-interactive:focus-visible > .msb .msb-glass { box-shadow: inset 0 0 0 2px #e87836, 0 18px 40px -14px rgba(0,0,0,0.95); }

/* ── Compare panel ─────────────────────────────────────────────── */
.msc {
  position: absolute; left: 24px; top: 68px; bottom: 92px; z-index: 3; width: clamp(320px, 34%, 400px);
  display: flex; flex-direction: column; gap: 14px; padding: 18px 18px 14px; border-radius: 20px; overflow-y: auto; scrollbar-width: none;
  color: #f5f5f7; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; font-variant-numeric: tabular-nums;
  background: linear-gradient(180deg, rgba(40,40,44,0.72) 0%, rgba(12,12,14,0.86) 100%);
  backdrop-filter: blur(22px) saturate(1.3); -webkit-backdrop-filter: blur(22px) saturate(1.3);
  box-shadow: inset 0 0 0 1px rgba(204,85,0,0.45), inset 0 1px 0 rgba(255,255,255,0.12), 0 30px 60px -30px rgba(0,0,0,0.95);
}
.msc::-webkit-scrollbar { display: none; }
.msc-eyebrow { margin: 0; color: #a1a1a6; font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; }
.msc-head h3 { margin: 6px 0 0; font-size: 22px; font-weight: 600; letter-spacing: -0.02em; }
.msc-need { margin: 6px 0 0; color: #d1d1d6; font-size: 13px; }
.msc-need b { color: #fff; font-weight: 600; }
.msc-options { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.msc-option {
  padding: 12px 13px; border-radius: 14px; background: rgba(255,255,255,0.045); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.09);
  transition: box-shadow 180ms ease, background-color 180ms ease;
}
.msc-option[data-best="true"] { background: rgba(204,85,0,0.1); box-shadow: inset 0 0 0 1.5px rgba(232,120,54,0.85); }
.msc-option[data-highlight="true"] { background: rgba(255,255,255,0.08); box-shadow: inset 0 0 0 2px #e87836; }
.msc-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.msc-supplier { font-size: 14.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.msc-tag { flex: none; padding: 2px 8px; border-radius: 999px; background: rgba(255,255,255,0.08); color: #d1d1d6; font-size: 11px; font-weight: 600; }
.msc-tag-best { background: rgba(204,85,0,0.32); color: #ffd2b5; }
.msc-facts { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 10px; margin-top: 10px; }
.msc-facts span { display: grid; gap: 2px; font-size: 14px; font-weight: 600; }
.msc-facts small { color: #8e8e93; font-size: 10px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; }
.msc-facts em { color: #a1a1a6; font-size: 11px; font-style: normal; font-weight: 500; }
.msc-facts em[data-tone="good"] { color: #6ee38f; } .msc-facts em[data-tone="risk"] { color: #ff8a80; }
.msc-note { margin: 8px 0 0; color: #8e8e93; font-size: 11.5px; line-height: 1.4; }
.msc-foot { margin-top: auto; padding-top: 4px; }
.msc-assume { padding: 0; border: 0; background: none; color: #e87836; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; text-align: left; }
.msc-assume:focus-visible { outline: 2px solid #e87836; outline-offset: 3px; border-radius: 4px; }
.msc-assumptions { margin: 8px 0 0; padding-left: 16px; color: #d1d1d6; font-size: 12px; line-height: 1.5; }

/* Materials tab call-to-action */
.mpc-cta { margin-top: 14px; }

@media (prefers-reduced-motion: reduce) {
  .msb, .msb-glass, .msc-option { transition: none; }
}
`;
