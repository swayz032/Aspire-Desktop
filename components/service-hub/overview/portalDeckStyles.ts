/** Fine film-grain smoke texture (SVG turbulence), used at low opacity inside the side panel. */
const SMOKE_NOISE = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='320' height='320'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.012 0.022' numOctaves='4' seed='7'/><feColorMatrix values='0 0 0 0 0.6  0 0 0 0 0.6  0 0 0 0 0.62  0 0 0 1.1 -0.35'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`,
)}")`;

/*
 * Card geometry: a smoky side panel (34%) + the photograph (66%), cropped around its subject.
 * The card is nearly as tall as Tim's rail; the cards behind peek out above it.
 */
export const portalDeckStyles = `
.pd-scroll {
  position: relative; height: 100%; min-height: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain;
  scrollbar-width: none; -ms-overflow-style: none; border-radius: 26px;
}
.pd-scroll::-webkit-scrollbar { display: none; width: 0; height: 0; }
.pd-deck { position: relative; width: 100%; }
.pd-stage {
  position: sticky; top: 0; display: grid; justify-items: center; align-items: start; overflow: hidden;
  perspective: 1800px; padding: 0 clamp(40px, 5vw, 96px); container-type: size;
}
.pd-card-wrap {
  grid-column: 1; grid-row: 1;
  width: 100%; max-width: 1500px; height: 85cqh;
  margin-top: 11cqh; /* the cards behind peek out into this space */
  transform-origin: 50% 25%; will-change: transform, filter;
}
.pd-card {
  position: relative; display: grid; grid-template-columns: 34% 66%; height: 100%;
  overflow: hidden; border-radius: 24px; background: #0b0c0e; isolation: isolate; container-type: inline-size;
  border: 1px solid rgba(255,255,255,0.12);
  box-shadow: 0 50px 90px -35px rgba(0,0,0,0.85), 0 0 0 1px rgba(0,0,0,0.4);
}

/* ── Left: smoky charcoal panel, title + Enter only ── */
.pd-side {
  position: relative; min-width: 0; overflow: hidden;
  background:
    radial-gradient(90% 70% at 0% 20%, rgba(70,68,72,0.28) 0%, rgba(70,68,72,0) 70%),
    radial-gradient(80% 60% at 20% 100%, rgba(60,58,62,0.22) 0%, rgba(60,58,62,0) 70%),
    linear-gradient(160deg, #141517 0%, #0c0d0f 55%, #08090a 100%);
}
.pd-smoke {
  position: absolute; inset: 0; pointer-events: none;
  background:
    radial-gradient(36% 30% at 18% 26%, rgba(150,148,150,0.16) 0%, rgba(150,148,150,0) 70%),
    radial-gradient(42% 34% at 70% 70%, rgba(130,128,130,0.12) 0%, rgba(130,128,130,0) 70%),
    ${SMOKE_NOISE};
  background-size: auto, auto, 420px 420px;
  mix-blend-mode: screen; opacity: 0.7;
}
.pd-copy {
  position: absolute; inset: 0; z-index: 2; display: flex; flex-direction: column; justify-content: center;
  gap: clamp(18px, 2.4cqw, 30px); padding: 0 9% 0 11%;
}
.pd-title {
  margin: 0; color: #fff; font-family: inherit; font-weight: 500; letter-spacing: -0.03em; line-height: 1.04;
  font-size: clamp(32px, 5cqw, 72px); text-wrap: balance;
}

/* ── Right: the photograph, feathered into the panel with smoke ── */
.pd-media { position: relative; min-width: 0; overflow: hidden; }
.pd-image {
  position: absolute; left: 0; top: -3%; width: 100%; height: 106%; object-fit: cover; display: block;
  user-select: none; -webkit-user-drag: none;
}
.pd-feather {
  position: absolute; inset: 0 auto 0 0; width: 22%; pointer-events: none;
  background: linear-gradient(90deg, #0b0c0e 0%, rgba(11,12,14,0.78) 22%, rgba(11,12,14,0.38) 55%, rgba(11,12,14,0) 100%);
}
.pd-feather::after {
  content: ''; position: absolute; inset: 0;
  background: ${SMOKE_NOISE}; background-size: 420px 420px; mix-blend-mode: screen; opacity: 0.5;
  -webkit-mask-image: linear-gradient(90deg, #000 0%, transparent 100%); mask-image: linear-gradient(90deg, #000 0%, transparent 100%);
}

/* ── Enter: ShinyButton (components/ui/ShinyButton.web.tsx); only placement here ── */
.pd-enter { align-self: flex-start; }
.pd-copy .pd-enter > span { white-space: nowrap; }
/* Smaller cards (laptops): a tighter button so labels stay on one line inside the panel. */
@container (max-width: 980px) {
  .pd-copy { padding: 0 7% 0 9%; }
  .pd-copy .pd-enter { padding: 0.85rem 1.4rem; font-size: 0.95rem; gap: 8px; }
  .pd-copy .pd-enter > span { gap: 8px; }
}

.pd-dim { position: absolute; inset: 0; z-index: 3; pointer-events: none; background: #0a0c14; }

`;
