/**
 * Magic Canvas stage — web styles (Service Hub, Magic Canvas V1.1).
 *
 * Geometry follows the Estimate Studio outer canvas (one rounded surface, transparent fill,
 * content clipped). The burnt-orange perimeter is Tim's presence: an inset glow painted ABOVE
 * the stage content, contained inside the rim — nothing bleeds outward (founder-rejected look).
 *   idle        slow breathing (8s)
 *   connecting  restrained, quicker breathing
 *   listening   gentle breathing (4.5s)
 *   speaking    follows Tim's actual output volume via --mcs-level (0..1), set per frame
 * Reduced motion: steady perimeter, no breathing, speaking shown as a fixed brighter rim.
 */
export const magicStageStyles = `
/* Page frame: same grid as the Service Hub Overview, but the canvas keeps a "wide, not ultra-wide"
   shape tied to the available height (founder: "wide but just right"). The grid track (3:2) fixes
   where the canvas + Tim rail group sits, centered; the canvas itself is a little narrower (1.42:1)
   and hugs the rail, so only its LEFT edge comes in (founder: "a little less wide on the left").
   Both shrink below that on smaller screens. */
.svo.svo-canvas {
  --mcs-track-aspect: 1.5;
  --mcs-aspect: 1.42;
  --mcs-h: max(640px, 100vh - 124px);
  grid-template-columns: minmax(0, calc(var(--mcs-h) * var(--mcs-track-aspect))) clamp(340px, 21vw, 420px);
  justify-content: center;
}
.svo.svo-canvas > .svo-main { justify-self: end; width: min(100%, calc(var(--mcs-h) * var(--mcs-aspect))); }
@media (max-width: 1023px) {
  .svo.svo-canvas { grid-template-columns: 1fr; }
  .svo.svo-canvas > .svo-main { width: 100%; }
}

.mcs {
  --mcs-orange: 204,85,0;      /* #CC5500 */
  --mcs-highlight: 232,120,54; /* #E87836 */
  --mcs-r: 14px;
  position: relative; isolation: isolate; width: 100%; height: 100%; min-height: 0;
  border-radius: var(--mcs-r); overflow: hidden; background: transparent;
}
.mcs-surface { position: absolute; inset: 0; z-index: 0; border-radius: inherit; }

.mcs-aura, .mcs-voice { position: absolute; inset: 0; z-index: 2; border-radius: inherit; pointer-events: none; }
.mcs-aura {
  box-shadow:
    inset 0 0 0 1px rgba(var(--mcs-orange), 0.55),
    inset 0 0 24px rgba(var(--mcs-orange), 0.20),
    inset 0 0 96px rgba(var(--mcs-orange), 0.09);
  animation: mcs-breathe 8s ease-in-out infinite;
}
.mcs[data-voice="connecting"] .mcs-aura { animation-duration: 3.2s; }
.mcs[data-voice="listening"] .mcs-aura { animation-duration: 4.5s; }
.mcs[data-voice="speaking"] .mcs-aura { animation: none; opacity: 0.85; }
@keyframes mcs-breathe { 0%, 100% { opacity: 0.5; } 50% { opacity: 1; } }

.mcs-voice {
  opacity: var(--mcs-level, 0);
  transition: opacity 90ms linear;
  box-shadow:
    inset 0 0 0 1.5px rgba(var(--mcs-highlight), 0.9),
    inset 0 0 40px rgba(var(--mcs-orange), 0.36),
    inset 0 0 140px rgba(var(--mcs-orange), 0.15);
}
.mcs:not([data-voice="speaking"]) .mcs-voice { opacity: 0; transition-duration: 420ms; }

.mcs-sr {
  position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden;
  clip: rect(0 0 0 0); white-space: nowrap; border: 0;
}

@media (prefers-reduced-motion: reduce) {
  .mcs-aura { animation: none; opacity: 0.8; }
  .mcs[data-voice="speaking"] .mcs-voice { opacity: 0.6; transition: none; }
}
`;
