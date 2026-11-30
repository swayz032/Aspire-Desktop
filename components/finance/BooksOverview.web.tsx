import React, { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import WarpCarousel, { type WarpCard } from '@/components/ui/warp-carousel.web';
import { FinanceTopNav } from './FinanceTopNav';

const cards: WarpCard[] = [
  { title: 'Money Trail', value: '', footer: 'See where your money went', accent: '#ffbd45', glow: '#ffad24', artwork: '/finance-books/money-trail-v2.webp' },
  { title: 'Books Health', value: '', footer: 'Know what needs a second look', accent: '#ff665c', glow: '#ff5147', artwork: '/finance-books/books-health-v2.webp' },
  { title: 'Tax Strategy Studio', value: '', footer: 'Explore what-if scenarios', accent: '#5c9eff', glow: '#3b82f6', artwork: '/finance-books/tax-strategy-studio-v2.webp' },
];

const css = `
html.books-overview-responsive,html.books-overview-responsive body{min-width:0!important}
html.books-overview-responsive{zoom:1!important}
.books-overview{height:100dvh;width:100%;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);row-gap:8px;padding:14px 0 max(12px,env(safe-area-inset-bottom));overflow:hidden;overflow:clip;background:#0d0d0f;color:#fff;isolation:isolate;font-family:system-ui,sans-serif;position:relative;box-sizing:border-box}
.books-overview>.finance-top-navigation{box-sizing:border-box;padding-top:8px}
.books-overview button{font:inherit;cursor:pointer}
.books-overview button:focus-visible,.books-overview .books-warp:focus-visible{outline:2px solid #8abaff!important;outline-offset:3px}
.books-overview .books-heading{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.books-warp{justify-self:center;align-self:stretch;margin-top:10px;--books-stage-fade:linear-gradient(to bottom,transparent,#000 9%,#000 91%,transparent)}
.books-warp canvas{-webkit-mask-image:var(--books-stage-fade);mask-image:var(--books-stage-fade)}
@media(max-width:639px){.books-overview{height:100svh}.books-overview .books-warp{width:max(100%,min(140vw,720px))!important}}
`;

export default function BooksOverview() {
  const [selected, setSelected] = useState(0);
  const wheel = useRef({ lastEvent: -Infinity, distance: 0, used: false });
  useFocusEffect(useCallback(() => {
    const root = document.documentElement;
    root.classList.add('books-overview-responsive');
    return () => root.classList.remove('books-overview-responsive');
  }, []));
  const select = (index: number) => setSelected((index + cards.length) % cards.length);

  function handleWheel(event: React.WheelEvent<HTMLElement>) {
    if (event.ctrlKey || !(event.target instanceof Element) || !event.target.closest('.books-warp')) return;
    const gesture = wheel.current;
    if (event.timeStamp - gesture.lastEvent > 240) {
      gesture.distance = 0;
      gesture.used = false;
    }
    gesture.lastEvent = event.timeStamp;
    if (gesture.used) return;

    const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
    const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 64 : 1;
    gesture.distance += delta * multiplier;
    if (Math.abs(gesture.distance) < 44) return;

    gesture.used = true;
    const step = Math.sign(gesture.distance);
    setSelected(current => (current + step + cards.length) % cards.length);
  }

  return <main className="books-overview" data-testid="books-overview" onWheel={handleWheel}>
    <style>{css}</style>
    <FinanceTopNav />
    <h1 className="books-heading">Books Overview</h1>
    <WarpCarousel cards={cards} index={selected} onIndexChange={select} ariaLabel="Books experiences"
      background="#0d0d0f" autoplay={false} warp={0.2} inwardRestingCards className="books-warp"
      style={{ height: 'auto', minHeight: 0, aspectRatio: 'auto' }} />
  </main>;
}
