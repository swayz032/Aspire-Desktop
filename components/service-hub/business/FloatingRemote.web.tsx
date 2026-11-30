/**
 * Floating glass remote — bottom-centre control of the Magic Canvas (V1.1 DESIGN_CONSTITUTION).
 * Portal level: the three primary lenses (My Jobs / My Schedule / My Workforce). Inside a project:
 * the project contexts. The selected option is the SAME ShinyButton as the Service Hub portal cards
 * (founder direction), with its rotating border light off; it slides to the chosen option (shared
 * layout). Other options are quiet text on the smoky glass track. Recedes only when idle — never while
 * hovered or focused — and restores on any pointer or key. While Tim's voice session is live it
 * carries his state and a Stop control (no separate widget).
 */
import React, { useEffect, useRef, useState } from 'react';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { ShinyButton } from '@/components/ui/ShinyButton.web';
import type { TestTimVoiceState } from '@/hooks/useTestTimVoice.web';
import { PROJECT_CONTEXTS, type ProjectContext } from './ProjectContexts.web';

export type Lens = 'jobs' | 'schedule' | 'workforce';
export const LENSES: { value: Lens; label: string }[] = [
  { value: 'jobs', label: 'My Jobs' },
  { value: 'schedule', label: 'My Schedule' },
  { value: 'workforce', label: 'My Workforce' },
];

const IDLE_MS = 4_000;
const EASE = [0.23, 1, 0.32, 1] as const;

type VoiceProps = { state: TestTimVoiceState; stop: () => void };
type Props =
  | { mode: 'portal'; value: Lens; onChange: (lens: Lens) => void; voice?: VoiceProps }
  | { mode: 'project'; value: ProjectContext; onChange: (context: ProjectContext) => void; voice?: VoiceProps };

const VOICE_WORDS: Record<TestTimVoiceState, string> = { idle: '', connecting: 'Connecting', listening: 'Listening', speaking: 'Speaking' };

export function FloatingRemote(props: Props) {
  const [idle, setIdle] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const reduce = useReducedMotion() ?? false;

  useEffect(() => {
    const wake = () => {
      setIdle(false);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setIdle(true), IDLE_MS);
    };
    wake();
    window.addEventListener('pointermove', wake, { passive: true });
    window.addEventListener('keydown', wake);
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('keydown', wake);
    };
  }, []);

  const items: { value: string; label: string }[] = props.mode === 'portal' ? LENSES : PROJECT_CONTEXTS;
  const select = (value: string) => (props.onChange as (v: string) => void)(value);
  const voice = props.voice && props.voice.state !== 'idle' ? props.voice : null;

  /** Arrow keys move the selection, like a native segmented control. */
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const i = items.findIndex((it) => it.value === props.value);
    const next = items[(i + (event.key === 'ArrowRight' ? 1 : items.length - 1)) % items.length];
    select(next.value);
    window.requestAnimationFrame(() => {
      (event.currentTarget.querySelector(`[data-value="${next.value}"] button`) as HTMLButtonElement | null)?.focus();
    });
  };

  return (
    <div className="mcr" data-idle={idle} data-mode={props.mode}>
      <LayoutGroup id={`mcr-${props.mode}`}>
        <div className="mcr-track" role="group" aria-label={props.mode === 'portal' ? 'View' : 'Project details'} onKeyDown={onKeyDown}>
          {items.map((item) => {
            const selected = item.value === props.value;
            return (
              <span key={item.value} className="mcr-slot" data-value={item.value}>
                {selected ? (
                  <motion.span
                    layoutId="mcr-selected"
                    className="mcr-selected"
                    transition={reduce ? { duration: 0 } : { duration: 0.32, ease: EASE }}
                  >
                    <ShinyButton
                      size="sm"
                      sweep={false}
                      label={item.label}
                      className="mcr-shiny"
                      aria-pressed
                      onClick={() => select(item.value)}
                    />
                  </motion.span>
                ) : (
                  <button type="button" className="mcr-item" aria-pressed={false} onClick={() => select(item.value)}>
                    {item.label}
                  </button>
                )}
              </span>
            );
          })}
        </div>
      </LayoutGroup>
      {voice && (
        <div className="mcr-voice" role="status" data-state={voice.state}>
          <i aria-hidden="true" />
          <span>Tim · {VOICE_WORDS[voice.state]}</span>
          <button type="button" onClick={voice.stop} aria-label="Stop talking with Tim">Stop</button>
        </div>
      )}
    </div>
  );
}
