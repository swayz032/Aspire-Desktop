import React, { useEffect, useRef } from 'react';
import type { TestTimVoiceState } from '@/hooks/useTestTimVoice.web';

type Props = {
  /** Accessible name of the stage (the portal question). */
  title: string;
  /** Tim's actual voice session state; idle when no session runs. */
  voiceState?: TestTimVoiceState;
  /** Live output volume (0..1) from the voice session; read only while Tim is speaking. */
  getOutputVolume?: () => number;
  /** A studio can supply its own palette and flow layout. */
  className?: string;
  children?: React.ReactNode;
};

/**
 * The persistent Magic Canvas stage. One surface whose identity survives every focus and
 * perspective change; content (map, project focus, lenses) mounts into the surface later.
 * The perimeter aura reflects Tim's real session state — it never animates a fake amplitude.
 */
export function MagicStage({ title, voiceState = 'idle', getOutputVolume, className, children }: Props) {
  const stage = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    el.style.setProperty('--mcs-level', '0');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (voiceState !== 'speaking' || reduce || !getOutputVolume) return;

    let frame = 0;
    let level = 0;
    const tick = () => {
      // Speech volume sits low in 0..1; sqrt lifts quiet syllables, smoothing removes flicker.
      const target = Math.min(1, Math.sqrt(Math.max(0, getOutputVolume())) * 1.35);
      level += (target - level) * (target > level ? 0.35 : 0.12);
      el.style.setProperty('--mcs-level', level.toFixed(3));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      el.style.setProperty('--mcs-level', '0');
    };
  }, [voiceState, getOutputVolume]);

  return (
    <section ref={stage} className={className ? "mcs " + className : "mcs"} aria-labelledby="mcs-title" data-voice={voiceState}>
      <h1 id="mcs-title" className="mcs-sr">{title}</h1>
      <div className="mcs-surface">{children}</div>
      <span className="mcs-aura" aria-hidden="true" />
      <span className="mcs-voice" aria-hidden="true" />
    </section>
  );
}
