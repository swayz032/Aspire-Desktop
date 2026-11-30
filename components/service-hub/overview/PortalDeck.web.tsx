/**
 * Service Hub Overview portals.
 *
 * Motion language from "Scroll Stacking Cards" by Aakash Mehra
 * (21st.dev/@aakashmehra/components/scroll-stacking-cards): one spring-smoothed
 * scroll value drives every card, with perspective tilt, focus blur and depth.
 * Aspire runs it as a peel stack so the deck reads as a stack from the first
 * frame: all portals start stacked (the ones behind peek out above, smaller and
 * dimmer); scrolling peels the front card away toward the viewer — the reverse of
 * Aakash's arrival — and the next card steps forward. The deck scrolls inside its
 * own column beside Tim's rail.
 */
import React, { useRef, useState } from 'react';
import { MotionConfig, motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { useRouter, type Href } from 'expo-router';
import { ShinyButton } from '@/components/ui/ShinyButton.web';
import { portalDeckStyles } from './portalDeckStyles';

export type Portal = {
  id: string;
  title: string;
  /** Button label: plain words an owner would say. */
  cta: string;
  image: string;
  /** Alt text describing the photograph. */
  alt: string;
  route: Href;
  /** CSS object-position: keeps the photo's subject in frame inside the taller card. */
  focus?: string;
};

export const PORTALS: Portal[] = [
  {
    id: 'business',
    title: 'How is my business running?',
    cta: 'Check my business',
    image: '/service-hub/overview/portal-business-v2.webp',
    alt: 'Aerial view of active construction projects with progress markers',
    route: '/service-hub/business' as Href,
    focus: '85% 50%',
  },
  {
    id: 'attention',
    title: 'What needs my attention?',
    cta: 'See what’s urgent',
    image: '/service-hub/overview/portal-attention-v2.webp',
    alt: 'Site lead in a hard hat reviewing blueprints on an active construction site',
    route: '/service-hub/scheduling' as Href,
    focus: '88% 50%',
  },
  {
    id: 'growth',
    title: 'How can I grow my business?',
    cta: 'Find growth',
    image: '/service-hub/overview/portal-growth-v2.webp',
    alt: 'Architectural building model, hard hat and blueprints on a desk overlooking a construction site',
    route: '/service-hub/service-lab' as Href,
    focus: '60% 50%',
  },
];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeIn = (t: number) => t * t; // the peel gathers speed as it leaves
const PEEK = 4.6; // cqh each card behind rises above the one in front
const SHRINK = 0.05; // scale step per card behind
const LEAVE = 118; // cqh the front card travels as it peels away

export function PortalDeck({ portals = PORTALS }: { portals?: Portal[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const deck = useRef<HTMLElement>(null);
  const reduce = useReducedMotion() ?? false;
  const count = portals.length;
  const { scrollYProgress } = useScroll({ container: scroller, target: deck, offset: ['start start', 'end end'] });
  // light, critically damped smoothing: follows the wheel closely, never overshoots
  const progress = useSpring(scrollYProgress, { stiffness: 380, damping: 48, mass: 0.35 });

  return (
    <MotionConfig reducedMotion="user">
      <style>{portalDeckStyles}</style>
      <div className="pd-scroll" ref={scroller}>
        {/* one stage-height of scroll per card; the stage stays pinned while the deck is peeled */}
        <section ref={deck} className="pd-deck" style={{ height: `${Math.max(1, count) * 100}%` }} aria-label="Service Hub portals">
          <div className="pd-stage" style={{ height: `${100 / Math.max(1, count)}%` }}>
            {portals.map((p, i) => (
              <PortalCard key={p.id} p={p} i={i} count={count} progress={progress} still={reduce} />
            ))}
          </div>
        </section>
      </div>
    </MotionConfig>
  );
}

function PortalCard({ p, i, count, progress, still }: {
  p: Portal; i: number; count: number; progress: MotionValue<number>; still: boolean;
}) {
  const router = useRouter();
  const span = Math.max(1, count - 1);
  /** Distance from the front: 0 = front, >0 = waiting behind, <0 = peeling away. */
  const d = (v: number) => i - v * span;
  const leave = (v: number) => easeIn(clamp01(-d(v)));
  const depth = (v: number) => Math.min(3, Math.max(0, d(v)));

  const y = useTransform(progress, (v) => `${leave(v) * LEAVE - depth(v) * PEEK}cqh`);
  const rotateX = useTransform(progress, (v) => -leave(v) * 26 + depth(v) * 2);
  const scale = useTransform(progress, (v) => 1 + leave(v) * 0.04 - depth(v) * SHRINK);
  const filter = useTransform(progress, (v) => `blur(${(leave(v) * 12 + depth(v) * 0.6).toFixed(2)}px)`);
  const dim = useTransform(progress, (v) => Math.min(0.7, depth(v) * 0.24));
  const opacity = useTransform(progress, (v) => clamp01(3 - d(v))); // the fourth card back stays hidden
  // subtle parallax: the photograph drifts against its card
  const imageY = useTransform(progress, (v) => `${Math.max(-1, Math.min(1, d(v))) * 2.5}%`);
  // the title and Enter belong to the front card only
  const focus = (v: number) => clamp01(1 - Math.abs(d(v)) / 0.45);
  const copyOpacity = useTransform(progress, (v) => focus(v));
  const copyY = useTransform(progress, (v) => `${(1 - focus(v)) * 18}px`);
  // reduced motion: no travel or blur; the stack simply steps forward
  const stillY = useTransform(progress, (v) => (d(v) < -0.5 ? `${LEAVE}cqh` : `${-depth(v) * PEEK}cqh`));
  const stillScale = useTransform(progress, (v) => 1 - depth(v) * SHRINK);

  const isFront = (v: number) => Math.abs(d(v)) < 0.5;
  const [front, setFront] = useState(() => isFront(progress.get()));
  useMotionValueEvent(progress, 'change', (v) => {
    const next = isFront(v);
    if (next !== front) setFront(next);
  });

  return (
    <motion.article
      className="pd-card-wrap"
      aria-label={p.title}
      style={{ zIndex: count - i, opacity, ...(still ? { y: stillY, scale: stillScale } : { y, rotateX, scale, filter }) }}
    >
      <div className="pd-card">
        {/* left: smoky panel that holds only the title and Enter */}
        <div className="pd-side">
          <span className="pd-smoke" aria-hidden="true" />
          <motion.div
            className="pd-copy"
            aria-hidden={!front}
            style={{ pointerEvents: front ? 'auto' : 'none', ...(still ? { opacity: front ? 1 : 0 } : { opacity: copyOpacity, y: copyY }) }}
          >
            <h2 className="pd-title">{p.title}</h2>
            <ShinyButton
              className="pd-enter"
              label={p.cta}
              aria-label={`${p.cta}: ${p.title}`}
              icon={<ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />}
              tabIndex={front ? 0 : -1}
              onClick={() => router.push(p.route)}
            />
          </motion.div>
        </div>
        {/* right: the photograph, feathered into the panel */}
        <div className="pd-media">
          <motion.img
            className="pd-image"
            src={p.image}
            alt={p.alt}
            loading="eager"
            decoding="async"
            draggable={false}
            style={{ objectPosition: p.focus ?? '50% 50%', ...(still ? {} : { y: imageY }) }}
          />
          <span className="pd-feather" aria-hidden="true" />
        </div>
        <motion.div aria-hidden className="pd-dim" style={{ opacity: dim }} />
      </div>
    </motion.article>
  );
}
