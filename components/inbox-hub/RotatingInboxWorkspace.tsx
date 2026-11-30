import React, { useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Clock3, Layers3, Monitor } from 'lucide-react';
import { InboxViewRemote } from './InboxViewRemote';

export const inboxViews = [
  { id: 'screen', label: 'Office Screen', Icon: Monitor },
  { id: 'workspace', label: 'Eli’s Workspace', Icon: Layers3 },
  { id: 'follow-through', label: 'Follow-through', Icon: Clock3 },
] as const;

export function viewIndex(turn: number) {
  return (turn % inboxViews.length + inboxViews.length) % inboxViews.length;
}

export function RotatingInboxWorkspace({ turn, onChange, faces }: {
  turn: number;
  onChange: (index: number) => void;
  faces: readonly [React.ReactNode, React.ReactNode, React.ReactNode];
}) {
  const reduced = useReducedMotion();
  const active = viewIndex(turn);
  const scene = useRef<HTMLDivElement>(null);
  const contents = useRef<(HTMLDivElement | null)[]>([]);
  const [geometry, setGeometry] = useState({ width: 900, heights: [760, 800, 800] });
  const [settledTurn, setSettledTurn] = useState(turn);
  const moving = !reduced && turn !== settledTurn;

  useLayoutEffect(() => {
    const measure = () => {
      const width = scene.current?.clientWidth || 900;
      const heights = contents.current.map(face => face?.offsetHeight || 0);
      setGeometry(previous => width === previous.width && heights.every((height, index) => height === previous.heights[index])
        ? previous : { width, heights });
    };
    const observer = new ResizeObserver(measure);
    if (scene.current) observer.observe(scene.current);
    contents.current.forEach(face => { if (face) observer.observe(face); });
    measure();
    return () => observer.disconnect();
  }, []);

  const depth = geometry.width / (2 * Math.sqrt(3));
  return <div className="ih-workspace">
    <InboxViewRemote views={inboxViews} active={inboxViews[active].id} label="Inbox workspace views"
      prefix="ih-tab" panelId={id => `ih-face-${id}`} onChange={(_, index) => onChange(index)}/>
    <div ref={scene} className="ih-scene" data-view={inboxViews[active].id} data-reduced={!!reduced} data-transitioning={moving}
      style={{ perspective: Math.max(1400, geometry.width * 2.5), '--ih-face-height': `${geometry.heights[active]}px` } as React.CSSProperties}
    >
      <motion.div className="ih-block" initial={false}
        style={{ z: reduced ? 0 : -depth }}
        animate={{ rotateY: reduced ? 0 : -turn * 120 }}
        transition={{ duration: reduced ? 0 : 0.65, ease: [0.22, 0.68, 0.18, 1] }}
        onAnimationComplete={() => setSettledTurn(turn)}
      >
        {inboxViews.map(({ id }, index) => <div key={id} id={`ih-face-${id}`}
          className="ih-face" role="tabpanel" aria-labelledby={`ih-tab-${id}`}
          aria-hidden={index !== active || moving} inert={index !== active || moving}
          style={{ transform: reduced ? undefined : `rotateY(${index * 120}deg) translateZ(${depth}px)` }}
        >
          <div ref={element => { contents.current[index] = element; }}>{faces[index]}</div>
        </div>)}
      </motion.div>
    </div>
  </div>;
}
