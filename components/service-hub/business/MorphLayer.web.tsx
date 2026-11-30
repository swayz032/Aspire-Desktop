/**
 * Shared-object transitions between lenses (MASTER_SPEC "Visual state and transform model":
 * measured source/target rectangles, Aspire-owned proxies, then hand over to the real target).
 * Each job keeps its identity: its proxy (photo + name) flies from where the job is now — map bubble,
 * schedule card or crew card — to where it lives in the next lens, then the real element fades in.
 */
import React from 'react';
import { motion } from 'motion/react';
import type { Rect } from './heroLayout';

export type Flight = { id: string; name: string; tone: string; photo?: string; from: Rect; to: Rect };

const EASE = [0.23, 1, 0.32, 1] as const;
export const MORPH_S = 0.46;
export const MORPH_STAGGER_S = 0.035;

export function MorphLayer({ flights, onDone }: { flights: Flight[]; onDone: () => void }) {
  return (
    <div className="mmo" aria-hidden="true">
      {flights.map((f, i) => (
        <motion.div
          key={f.id}
          className="mmo-proxy"
          data-tone={f.tone}
          initial={{ left: f.from.left, top: f.from.top, width: f.from.width, height: f.from.height, opacity: 1 }}
          animate={{ left: f.to.left, top: f.to.top, width: f.to.width, height: f.to.height, opacity: 1 }}
          transition={{ duration: MORPH_S, delay: i * MORPH_STAGGER_S, ease: EASE }}
          onAnimationComplete={i === flights.length - 1 ? onDone : undefined}
        >
          <span className="mmo-photo">{f.photo ? <img src={f.photo} alt="" /> : null}</span>
          <span className="mmo-name"><i />{f.name}</span>
        </motion.div>
      ))}
    </div>
  );
}

/** Element rect relative to a base element (the stage). */
export function relRect(r: DOMRect, base: DOMRect): Rect {
  return { left: r.left - base.left, top: r.top - base.top, width: r.width, height: r.height };
}

/** First visible element per data-morph-id inside a scope (DOM order = earliest card for schedules). */
export function collectMorphTargets(scope: ParentNode | null | undefined): Map<string, HTMLElement> {
  const out = new Map<string, HTMLElement>();
  scope?.querySelectorAll<HTMLElement>('[data-morph-id]').forEach((node) => {
    const id = node.dataset.morphId;
    if (!id || out.has(id)) return;
    const r = node.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) out.set(id, node);
  });
  return out;
}
