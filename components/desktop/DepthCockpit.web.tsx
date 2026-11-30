import React, { useRef, useState } from 'react';
import { useTenant } from '@/providers';
import DepthAvaWorkstation from './DepthAvaWorkstation.web';
import { DepthWeekCalendar } from './DepthWeekCalendar.web';
import DepthTodayPlan from './DepthTodayPlan.web';
import DepthInteractionMode from './DepthInteractionMode.web';
import DepthFinanceHub from './DepthFinanceHub.web';
import DepthServiceHub from './DepthServiceHub.web';
import { depthCockpitStyles } from './depthCockpitStyles';

const slides = [
  { id: 'ava', title: 'Ava Desk' },
  { id: 'calendar', title: 'Calendar' },
  { id: 'service', title: 'Service Hub' },
  { id: 'finance', title: 'Finance Hub' },
  { id: 'interaction', title: 'Interaction Mode' },
  { id: 'plan', title: 'Today’s Plan' },
] as const;

function canScrollInside(target: EventTarget | null, stage: HTMLElement, delta: number) {
  for (let element = target instanceof Element ? target : null; element && element !== stage; element = element.parentElement) {
    if (element.scrollHeight <= element.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(element).overflowY)) continue;
    if (delta < 0 ? element.scrollTop > 1 : element.scrollTop + element.clientHeight < element.scrollHeight - 1) return true;
  }
  return false;
}

export default function DepthCockpit() {
  const [{ active, opened, direction }, setCarousel] = useState({
    active: 0, opened: new Set([0]), direction: 0,
  });
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);
  const wheel = useRef({ time: -Infinity, distance: 0, used: false });
  const { tenant } = useTenant();
  const suiteId = tenant?.suiteId;
  const officeId = tenant?.officeId;

  function advance(step: number) {
    setCarousel(current => {
      const next = (current.active + step + slides.length) % slides.length;
      return { active: next, opened: new Set(current.opened).add(next), direction: step };
    });
  }

  return <div className="depth-cockpit" role="region" aria-label="Aspire Depth cockpit" tabIndex={0}
    data-direction={direction}
    onKeyDown={event => {
      if (event.target !== event.currentTarget || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
      event.preventDefault();
      advance(event.key === 'ArrowRight' ? 1 : -1);
    }}
    onPointerDownCapture={event => {
      if (event.pointerType !== 'touch' || !event.isPrimary || event.button !== 0 || !(event.target instanceof Element) ||
          !event.currentTarget.contains(event.target) ||
          event.target.closest('button, a, iframe, input, textarea, select, [role="button"], [data-cockpit-swipe-ignore]')) return;
      swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerUpCapture={event => {
      const gesture = swipe.current;
      if (gesture?.id !== event.pointerId) return;
      swipe.current = null;
      const x = event.clientX - gesture.x;
      const y = event.clientY - gesture.y;
      if (Math.abs(x) >= 55 && Math.abs(x) > Math.abs(y) * 1.45) advance(x < 0 ? 1 : -1);
    }}
    onPointerCancel={event => { if (swipe.current?.id === event.pointerId) swipe.current = null; }}
    onLostPointerCapture={event => { if (swipe.current?.id === event.pointerId) swipe.current = null; }}
    onWheel={event => {
      if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target) ||
          swipe.current || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const gesture = wheel.current;
      if (event.timeStamp - gesture.time > 220) { gesture.distance = 0; gesture.used = false; }
      gesture.time = event.timeStamp;
      if (gesture.used) return;
      if (canScrollInside(event.target, event.currentTarget, event.deltaY)) {
        gesture.used = true;
        return;
      }
      gesture.distance += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 55 : 1);
      if (Math.abs(gesture.distance) < 48) return;
      gesture.used = true;
      advance(gesture.distance > 0 ? 1 : -1);
    }}>
    <style>{depthCockpitStyles}</style>
    <span className="depth-cockpit-announcement" aria-live="polite">{slides[active].title}</span>
    <div className="depth-cockpit-ava" data-active={active === 0} inert={active !== 0}>
      <DepthAvaWorkstation />
    </div>
    {slides.map(({ id, title }, index) => {
      if (id === 'ava' || !opened.has(index)) return null;
      const selected = index === active;
      return <section key={id} className="depth-cockpit-slide" data-active={selected} data-slide={id}
        aria-label={title} hidden={!selected} inert={!selected}>
        {id === 'interaction' && <DepthInteractionMode />}
        {id === 'plan' && <DepthTodayPlan key={`${suiteId ?? 'local'}:${officeId ?? ''}`} suiteId={suiteId} officeId={officeId} />}
        {id === 'finance' && <DepthFinanceHub key={suiteId ?? 'local'} stageActive={selected} />}
        {id === 'service' && <DepthServiceHub stageActive={selected} />}
        {id === 'calendar' && <div className="depth-cockpit-content"><DepthWeekCalendar key={suiteId ?? 'local'} /></div>}
      </section>;
    })}
  </div>;
}
