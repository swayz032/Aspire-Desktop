import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react';
import { ArrowRight, Clock3, Pause, Play } from 'lucide-react';
import { popupScreenStyles } from './popupScreenStyles';
import { screenRequests, money } from './screenRequests';
import { ScreenRequestVisual } from './ScreenRequestVisual';

/** One request at a time, with separately revealed details on a persistent screen. */
export function OfficeMonitor({ active }: { active: boolean }) {
  const [clock, setClock] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const reflectionX = useMotionValue(0);
  const reflectionY = useMotionValue(0);
  const glassX = useSpring(reflectionX, { stiffness:65, damping:24 });
  const glassY = useSpring(reflectionY, { stiffness:65, damping:24 });
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduceMotion(preference.matches);
    update(); preference.addEventListener('change',update);
    return () => preference.removeEventListener('change',update);
  }, []);
  useEffect(() => {
    if (!active || paused || reduceMotion) return;
    const timer = window.setInterval(() => { if (!document.hidden) setClock(old => old + .25); },250);
    return () => window.clearInterval(timer);
  }, [active,paused,reduceMotion]);
  const request = screenRequests[Math.floor(clock / 20) % screenRequests.length];
  const reveal = (delay: number) => ({
    initial: reduceMotion ? false as const : { opacity:0, y:15 },
    animate: { opacity:1, y:0 },
    transition: { duration:reduceMotion ? 0 : .65, delay:reduceMotion ? 0 : delay },
  });
  return <div className="tv-screen" aria-label="Passive office popup screen" data-paused={!active || paused || reduceMotion} onPointerMove={event => {
    if (reduceMotion || paused || event.pointerType !== 'mouse') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    reflectionX.set(((event.clientX-bounds.left)/bounds.width-.5)*28);
    reflectionY.set(((event.clientY-bounds.top)/bounds.height-.5)*12);
  }} onPointerLeave={() => { reflectionX.set(0); reflectionY.set(0); }}>
    <style>{popupScreenStyles}</style>
    <div className="tv-screen-status"><span><i/> Your office, in view</span><button className="mb-icon" aria-label={paused || reduceMotion ? 'Play office screen' : 'Pause office screen'} disabled={reduceMotion} onClick={() => setPaused(!paused)}>{paused || reduceMotion ? <Play size={14}/> : <Pause size={14}/>}</button></div>
    <AnimatePresence mode="wait"><motion.div key={request.id} className={`tv-request tv-request-${request.type}`} data-request={request.id} initial={false} animate={{ opacity:1 }} exit={{ opacity:0, transition:{ duration:reduceMotion ? 0 : .35 } }}>
      <div className="tv-request-copy">
        <motion.div className="tv-sender" {...reveal(0)}><span>{request.initials}</span><div><strong>{request.company}</strong><small>{request.sender}</small></div></motion.div>
        <motion.div className="tv-request-message" {...reveal(.35)}><span className="tv-attention-status"><i/>{request.status}</span><h2>{request.headline}</h2>{request.amount !== undefined && <strong className="tv-request-amount">{money(request.amount,request.currency)}</strong>}<p>{request.detail}</p><div className="tv-request-deadline"><Clock3 size={17}/>{request.deadline}</div></motion.div>
        <motion.div className="tv-primary-team" {...reveal(1.1)}><span>{request.agent === 'tim' ? 'T' : <img src={`/images/staff/${request.agent}.png`} alt={request.agent}/>}</span>{request.agent !== 'eli' && <><ArrowRight size={16}/><span><img src="/images/staff/eli.png" alt="Eli"/></span></>}<div><strong>{request.agent[0].toUpperCase()+request.agent.slice(1)}{request.agent !== 'eli' ? ' + Eli' : ''}</strong><small>{request.progress}</small></div></motion.div>
      </div>
      <motion.div className="tv-request-visual" {...reveal(.65)}><ScreenRequestVisual request={request}/><span className="tv-document-light"/></motion.div>
    </motion.div></AnimatePresence>
    <div className="tv-glass" aria-hidden="true"><motion.div className="tv-glass-reflection" style={{ x:reduceMotion ? 0 : glassX, y:reduceMotion ? 0 : glassY }}/><span className="tv-glass-edge"/></div>
    <div className="tv-screen-foot"><span>Illustrative email details / Sample data</span><span>One request. A clear next step.</span></div>
  </div>;
}
