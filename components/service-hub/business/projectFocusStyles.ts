/**
 * Living Project (focused project view) — web styles. Magic Canvas V1.1 ADQP:
 * one bright dominant subject (the photo at its true proportions), legible dark overlays,
 * clear reflective glass with a fine burnt-orange edge, tabular figures, 4/8 px rhythm.
 */
export const projectFocusStyles = `
.mpf {
  position: absolute; inset: 0; z-index: 2; overflow: hidden; border-radius: inherit;
  container-type: size; container-name: mpf; color: #f5f5f7;
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; font-variant-numeric: tabular-nums;
  /* Transparent: the ambient layer fades in over the map on enter and out again on exit. */
}

/* Ambient light: the same photo, blurred and dimmed — atmosphere, never a stretched picture. */
.mpf-ambient {
  position: absolute; inset: -12%; background: #050506 center / cover no-repeat;
  filter: blur(64px) saturate(1.25) brightness(0.42); transform: translateZ(0);
}
.mpf-shade {
  position: absolute; inset: 0; pointer-events: none;
  background:
    radial-gradient(120% 90% at 78% 50%, rgba(0,0,0,0) 0%, rgba(0,0,0,0.35) 70%, rgba(0,0,0,0.6) 100%),
    linear-gradient(90deg, rgba(5,5,6,0.82) 0%, rgba(5,5,6,0.5) 34%, rgba(5,5,6,0.08) 62%, rgba(5,5,6,0) 100%);
}

/* Job tabs other than Overview: an even dim over the backdrop so text reads anywhere on the stage. */
.mpf-dim { position: absolute; inset: 0; pointer-events: none; background: rgba(5,5,6,0.5); }
.mpf-tab { position: absolute; inset: 0; }

/* The photo itself: true aspect ratio, crisp, framed. */
.mpf-card {
  position: absolute; overflow: hidden; will-change: left, top, width, height;
  box-shadow: 0 0 0 1px rgba(255,255,255,0.10), 0 1px 0 0 rgba(255,255,255,0.14) inset, 0 40px 90px -30px rgba(0,0,0,0.95), 0 12px 30px -12px rgba(0,0,0,0.7);
  background: #121214;
}
.mpf-card img { display: block; width: 100%; height: 100%; object-fit: cover; user-select: none; }
.mpf-card-fallback { display: block; width: 100%; height: 100%; background: linear-gradient(160deg, #2a2a2e, #111113); }

/* Text column. */
/* The title lines up with the photo's top edge (the eyebrow sits just above it), so text and photo read as one
   composition that starts high on the stage. */
.mpf-col {
  position: absolute; left: 40px; top: max(28px, calc(var(--mpf-hero-top, 76px) - 26px)); bottom: 96px; width: clamp(300px, 30%, 390px);
  display: flex; flex-direction: column; justify-content: flex-start; gap: 0;
}
.mpf-eyebrow { margin: 0; color: #a1a1a6; font-size: 13px; font-weight: 400; line-height: 1.4; }
.mpf-eyebrow b { color: #e5e5ea; font-weight: 600; }
.mpf-title {
  margin: 10px 0 0; overflow: hidden; padding-bottom: 0.06em;
  font-size: clamp(30px, 3.3cqw, 46px); font-weight: 600; line-height: 1.06; letter-spacing: -0.028em;
}
.mpf-title > span { display: inline-block; }
.mpf-status { display: inline-flex; align-items: center; gap: 8px; margin: 14px 0 0; font-size: 14px; color: #f5f5f7; }
.mpf-status i { width: 8px; height: 8px; border-radius: 50%; background: #8e8e93; box-shadow: 0 0 0 3px rgba(142,142,147,0.22); }
.mpf-status[data-tone="good"] i { background: #30d158; box-shadow: 0 0 0 3px rgba(48,209,88,0.22); }
.mpf-status[data-tone="risk"] i { background: #ff453a; box-shadow: 0 0 0 3px rgba(255,69,58,0.22); }
.mpf-status[data-tone="watch"] i { background: #ffd60a; box-shadow: 0 0 0 3px rgba(255,214,10,0.22); }
.mpf-status[data-tone="upcoming"] i { background: #64d2ff; box-shadow: 0 0 0 3px rgba(100,210,255,0.22); }

.mpf-progress { display: flex; align-items: center; gap: 16px; margin-top: 28px; }
.mpf-ring { position: relative; width: 88px; height: 88px; flex: none; }
.mpf-ring svg { display: block; filter: drop-shadow(0 6px 16px rgba(204,85,0,0.18)); }
.mpf-ring-value {
  position: absolute; inset: 0; display: grid; place-items: center;
  font-size: 22px; font-weight: 600; letter-spacing: -0.02em;
}
.mpf-ring-value > span { display: inline-flex; align-items: baseline; line-height: 1; }
.mpf-ring-value small { font-size: 12px; font-weight: 500; color: #d1d1d6; margin-left: 1px; }
.mpf-progress-text { display: flex; flex-direction: column; gap: 4px; }
.mpf-progress-text span { font-size: 15px; font-weight: 500; }
.mpf-progress-text small { font-size: 12px; color: #a1a1a6; }

.mpf-brief-wrap { margin-top: 28px; }
.mpf-brief {
  display: block; border-radius: 20px;
  background: linear-gradient(180deg, rgba(58,58,62,0.34) 0%, rgba(18,18,20,0.62) 100%);
  box-shadow: inset 0 0 0 1px rgba(204,85,0,0.5), inset 0 1px 0 rgba(255,255,255,0.14), 0 24px 50px -24px rgba(0,0,0,0.9);
}
.mpf-brief-body { padding: 20px 22px 18px; max-height: calc(100cqh - 330px); min-height: 0; overflow-y: auto; scrollbar-width: none; }
.mpf-brief-body::-webkit-scrollbar { display: none; }
.mpf-insight { display: flex; gap: 12px; margin: 0; font-size: 17px; font-weight: 500; line-height: 1.45; letter-spacing: -0.01em; text-wrap: pretty; }
.mpf-insight i { flex: none; width: 8px; height: 8px; margin-top: 8px; border-radius: 50%; background: #8e8e93; }
.mpf-insight[data-tone="risk"] i { background: #ff453a; }
.mpf-insight[data-tone="watch"] i { background: #ffd60a; }
.mpf-insight[data-tone="good"] i { background: #30d158; }
.mpf-facts {
  display: grid; grid-template-columns: auto minmax(0,1fr); column-gap: 14px; row-gap: 6px;
  margin: 16px 0 0; padding-top: 16px; border-top: 1px solid rgba(255,255,255,0.08); font-size: 14px; line-height: 1.45;
}
.mpf-facts dt { color: #8e8e93; font-size: 10.5px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; padding-top: 2px; }
.mpf-facts dd { margin: 0; color: #f5f5f7; }

/* Narrow stages: photo on top, text below (heroRect() mirrors this breakpoint). */
@container mpf (max-width: 819px) {
  .mpf-col { top: auto; right: 40px; width: auto; bottom: 96px; justify-content: flex-end; }
  .mpf-progress, .mpf-brief-wrap { margin-top: 16px; }
  .mpf-shade { background: linear-gradient(0deg, rgba(5,5,6,0.9) 0%, rgba(5,5,6,0.4) 55%, rgba(5,5,6,0.1) 100%); }
}

@media (prefers-reduced-motion: reduce) {
  .mpf-card { will-change: auto; }
}
`;
