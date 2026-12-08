/**
 * "Enter project" entrance overlays (Zoom Slider, Circular Reveal, Image Reveal, Ink Blot). Every selector is scoped
 * under `.mpf .mpf-ent-` so nothing leaks outside the job view. The card frame and the blurred backdrop mirror
 * `.mpf-card` / `.mpf-ambient` / `.mpf-shade` (projectFocusStyles.ts) so the hand-off to the job view is invisible —
 * keep them in step if those change. z-index 3 sits above the job view's layers and below the floating remote.
 */
export const entranceStyles = `
.mpf .mpf-ent-root {
  position: absolute; inset: 0; z-index: 3; pointer-events: none; overflow: hidden; border-radius: inherit;
  contain: layout paint;
}
.mpf .mpf-ent-root img { display: block; width: 100%; height: 100%; object-fit: cover; user-select: none; -webkit-user-drag: none; }

/* The approved hero card's frame (mirrors .mpf-card). */
.mpf .mpf-ent-frame {
  box-shadow: 0 0 0 1px rgba(255,255,255,0.10), 0 1px 0 0 rgba(255,255,255,0.14) inset, 0 40px 90px -30px rgba(0,0,0,0.95), 0 12px 30px -12px rgba(0,0,0,0.7);
  background: #121214;
}
.mpf .mpf-ent-card { position: absolute; overflow: hidden; }

/* Zoom Slider: strip cards scale + clip on the compositor; the opening card owns the real frame. */
.mpf .mpf-ent-zoom-card {
  position: absolute; left: 0; top: 0; overflow: hidden; transform-origin: 0 0; background: #121214;
  will-change: transform, clip-path, opacity;
}
.mpf .mpf-ent-zoom-hero { position: absolute; overflow: hidden; will-change: left, top, width, height, border-radius; }

/* Circular Reveal: the job view's final composition behind a growing circle. */
.mpf .mpf-ent-circ-layer { position: absolute; inset: 0; will-change: clip-path; }
.mpf .mpf-ent-circ-ambient {
  position: absolute; inset: -12%; background: #050506 center / cover no-repeat;
  filter: blur(64px) saturate(1.25) brightness(0.42); transform: translateZ(0);
}
.mpf .mpf-ent-circ-shade {
  position: absolute; inset: 0;
  background:
    radial-gradient(120% 90% at 78% 50%, rgba(0,0,0,0) 0%, rgba(0,0,0,0.35) 70%, rgba(0,0,0,0.6) 100%),
    linear-gradient(90deg, rgba(5,5,6,0.82) 0%, rgba(5,5,6,0.5) 34%, rgba(5,5,6,0.08) 62%, rgba(5,5,6,0) 100%);
}
@container mpf (max-width: 819px) {
  .mpf .mpf-ent-circ-shade { background: linear-gradient(0deg, rgba(5,5,6,0.9) 0%, rgba(5,5,6,0.4) 55%, rgba(5,5,6,0.1) 100%); }
}

/* Image Reveal: a blurred, dimmed veil whose mask opens from the card's centre. */
.mpf .mpf-ent-img-veil { position: absolute; inset: 0; will-change: mask-image; }
.mpf .mpf-ent-img-veil img { filter: blur(18px) brightness(0.5); transform: scale(1.08); }

/* Ink Blot (lab): the frame's shadow settles in as the ink fills the card. */
.mpf .mpf-ent-ink-frame { position: absolute; background: transparent; }
.mpf .mpf-ent-ink-svg { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }
`;
