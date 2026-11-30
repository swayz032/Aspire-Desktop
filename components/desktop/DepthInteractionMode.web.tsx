import React, { useEffect, useRef, useState } from 'react';
import { useRouter, type Href } from 'expo-router';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { resolvePublicAssetUrl } from '@/lib/publicAssetUrl';
import { trackInteraction } from '@/lib/interactionTelemetry';
import { INTERACTION_MODES } from './DesktopHome';

const actions: Record<string, string> = {
  conference: 'Open call lobby',
  'front-desk': 'Open Front Desk',
  'inbox-hub': 'Open Inbox Hub',
};

// Image-led cards and circular controls adapted from ShadcnSpace's Apple Card Carousel (MIT).
export default function DepthInteractionMode() {
  const router = useRouter();
  const trackRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ previous: false, next: false });

  function updateEdges() {
    const track = trackRef.current;
    if (!track) return;
    const previous = track.scrollLeft > 2;
    const next = track.scrollLeft + track.clientWidth < track.scrollWidth - 2;
    setEdges(current => current.previous === previous && current.next === next ? current : { previous, next });
  }

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const observer = new ResizeObserver(updateEdges);
    observer.observe(track);
    return () => observer.disconnect();
  }, []);

  function scrollCards(direction: number) {
    const track = trackRef.current;
    const firstCard = track?.firstElementChild;
    if (!track || !firstCard) return;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    track.scrollBy({ left: direction * (firstCard.getBoundingClientRect().width + gap), behavior });
  }

  return <div className="depth-interaction">
    <div className="depth-interaction-track" ref={trackRef} onScroll={updateEdges} data-cockpit-swipe-ignore>
      {INTERACTION_MODES.map(mode => (
        <button className="depth-interaction-card" key={mode.id} type="button"
          onClick={() => {
            trackInteraction('button_press', 'interaction-mode-panel', { mode: mode.id, route: mode.route });
            router.push(mode.route as Href);
          }}>
          <img src={resolvePublicAssetUrl(`interaction-mode/${mode.id}.webp`)} alt="" draggable={false} />
          <span className="depth-interaction-copy">
            <strong>{mode.title}</strong>
            <span>{mode.subtitle}</span>
          </span>
          <span className="depth-interaction-action">
            <span>{actions[mode.id]}</span>
            <span className="depth-interaction-arrow"><ArrowUpRight size={17} aria-hidden="true" /></span>
          </span>
        </button>
      ))}
    </div>
    {(edges.previous || edges.next) && <div className="depth-interaction-controls">
      <button type="button" aria-label="Previous interaction modes" disabled={!edges.previous} onClick={() => scrollCards(-1)}><ArrowLeft size={17} /></button>
      <button type="button" aria-label="Next interaction modes" disabled={!edges.next} onClick={() => scrollCards(1)}><ArrowRight size={17} /></button>
    </div>}
  </div>;
}
