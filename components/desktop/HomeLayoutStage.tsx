import React, { useLayoutEffect, useRef, useState } from 'react';
import { Image } from 'react-native';
import { Asset } from 'expo-asset';
import { X } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import ThreeDBendCarousel, { type BendCarouselItem, type ThreeDBendCarouselRef } from '@/components/ui/three-d-bend-carousel';
import { Colors } from '@/constants/tokens';

const layouts: BendCarouselItem[] = [
  { id: 'desk', image: '', title: 'Aspire Desk' },
  { id: 'depth', image: '', title: 'Aspire Depth' },
];

const deskPreview = require('../../assets/images/aspire-desk-preview.webp');
export const depthLayoutPreview = require('../../assets/images/aspire-depth-preview.webp');
export const DESK_PREVIEW_ASPECT_RATIO = 3840 / 2925;
export const layoutSelection = {
  borderColor: Colors.orb.idle.light,
  boxShadow: `0 0 0 1px ${Colors.accent.blueLight}, 0 0 19px ${Colors.accent.blueMedium}, inset 0 0 12px ${Colors.accent.blueLight}`,
};

const styles = `
.aspire-layout-stage{position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-family:system-ui,sans-serif;pointer-events:none}
.aspire-layout-stage .layout-stage-close{display:grid;place-items:center;width:38px;height:38px;padding:0;border-radius:50%;border:1px solid #ffffff26;background:#171a20;color:#fff;cursor:pointer}
.aspire-layout-stage button:hover{border-color:#8da8cc}
.aspire-layout-stage button:focus-visible,.aspire-bend-carousel:focus-visible{outline:2px solid #7ab5ff;outline-offset:4px}
.aspire-layout-stage .layout-stage-close{position:absolute;top:18px;right:24px;pointer-events:auto;z-index:130}
.aspire-layout-stage .layout-stage-deck{position:relative;width:min(1100px,100%);height:100%;pointer-events:auto}
.aspire-bend-carousel{position:relative;display:grid;place-items:center;overflow:hidden;user-select:none;touch-action:none;cursor:grab}
.aspire-bend-carousel:active{cursor:grabbing}
.aspire-bend-carousel .bend-carousel-stage{position:relative;width:100%;height:100%;pointer-events:none}
.aspire-bend-carousel .aspire-bend-card{position:absolute;top:50%;left:50%;overflow:hidden;box-sizing:border-box;border:1px solid #62718a55;border-radius:14px;background:#111419;box-shadow:0 22px 64px #0009;pointer-events:auto;cursor:inherit}
.aspire-bend-carousel .aspire-bend-card[data-active="true"]{border-color:${layoutSelection.borderColor};box-shadow:0 22px 64px #0009,${layoutSelection.boxShadow}}
.aspire-bend-carousel .aspire-bend-card[data-active="true"]::after{content:"";position:absolute;top:0;left:8%;right:8%;height:1px;background:linear-gradient(90deg,transparent,${layoutSelection.borderColor},transparent);pointer-events:none;z-index:1}
.aspire-bend-carousel .layout-preview-image{width:100%;height:100%;pointer-events:none}
.aspire-bend-carousel .layout-depth-preview{display:block;box-sizing:border-box;width:100%;height:100%;padding:0;border:0;background:transparent;cursor:pointer}
.aspire-bend-carousel .layout-depth-preview img{display:block;width:100%;height:100%;object-fit:contain;pointer-events:none}
.aspire-bend-carousel .layout-depth-preview:focus-visible{outline-offset:-5px}
.aspire-layout-stage .layout-stage-dots{position:absolute;left:calc(50% + var(--preview-width) / 2 + clamp(12px,4vw,80px));top:50%;z-index:120;display:grid;transform:translateY(-50%)}
.aspire-layout-stage .layout-stage-dots button{display:grid;place-items:center;width:28px;height:28px;padding:0;border:0;border-radius:50%;background:transparent;cursor:pointer}
.aspire-layout-stage .layout-stage-dots button::before{content:"";width:7px;height:7px;border-radius:50%;background:#737e8e}
.aspire-layout-stage .layout-stage-dots button:hover::before{background:#c5d0df}
.aspire-layout-stage .layout-stage-dots button[aria-current="true"]::before{height:16px;border-radius:8px;background:#eef4ff}
.aspire-layout-stage .layout-stage-title{position:absolute;z-index:125;left:50%;top:calc(50% + var(--preview-height) / 2 + 14px);transform:translateX(-50%);margin:0;color:#fff;white-space:nowrap;text-align:center;font-size:clamp(18px,2vw,24px);line-height:1.2;font-weight:600;letter-spacing:-.018em;pointer-events:none}
@media(max-width:640px){.aspire-layout-stage .layout-stage-close{right:16px}.aspire-bend-carousel .aspire-bend-card{border-radius:11px}.aspire-layout-stage .layout-stage-dots{left:auto;right:4px}}
`;

export function HomeLayoutStage({ onClose, onOpenDepth }: { onClose: () => void; onOpenDepth: () => void }) {
  const deck = useRef<HTMLDivElement>(null);
  const carousel = useRef<ThreeDBendCarouselRef>(null);
  const [active, setActive] = useState(0);
  const [cardWidth, setCardWidth] = useState(640);
  const reducedMotion = useReducedMotion();

  useLayoutEffect(() => {
    const element = deck.current;
    if (!element) return;
    const update = () => {
      const gutter = window.innerWidth <= 640 ? 76 : 156;
      setCardWidth(Math.max(120, Math.floor(Math.min(740, element.clientWidth - gutter, element.clientHeight * .83))));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return <section className="aspire-layout-stage" data-testid="home-layout-stage" aria-label="Home layout">
    <style>{styles}</style>
    <button className="layout-stage-close" type="button" aria-label="Close home layout" onClick={onClose}><X size={20}/></button>
    <div className="layout-stage-deck" ref={deck} style={{ ['--preview-width' as string]: `${cardWidth}px`, ['--preview-height' as string]: `${cardWidth / DESK_PREVIEW_ASPECT_RATIO}px` }}>
      <ThreeDBendCarousel
        ref={carousel}
        items={layouts}
        className="aspire-bend-carousel"
        cardClassName="aspire-bend-card"
        width="100%"
        height="100%"
        orientation="vertical"
        aspectRatio={DESK_PREVIEW_ASPECT_RATIO}
        itemWidth={cardWidth}
        gap={-cardWidth / DESK_PREVIEW_ASPECT_RATIO * .34}
        perspective={1100}
        bendAngle={reducedMotion ? 0 : 28}
        depth={reducedMotion ? 0 : 145}
        damping={reducedMotion ? 1 : .13}
        activeScale={1}
        minOpacity={.52}
        loop={false}
        wheelBehavior="step"
        showControls={false}
        showIndicators={false}
        showGlare={false}
        autoPlay={false}
        onActiveChange={setActive}
        renderItem={item => item.id === 'depth' ? (
          <button
            className="layout-depth-preview"
            data-testid="home-layout-depth-preview"
            type="button"
            aria-label="Open Aspire Depth"
            onClick={event => { event.stopPropagation(); onOpenDepth(); }}
          >
            <img src={Asset.fromModule(depthLayoutPreview).uri} alt="" draggable={false} />
          </button>
        ) : (
          <div className="layout-preview-image" data-testid="home-layout-desk-preview">
            <Image source={deskPreview} style={{ width: '100%', height: '100%' }} resizeMode="contain" accessibilityLabel="Aspire Desk homepage preview" />
          </div>
        )}
      />
      <div className="layout-stage-dots" role="group" aria-label="Layout previews">
        {layouts.map((layout, index) => <button
          key={layout.id}
          type="button"
          aria-label={layout.title}
          aria-current={index === active ? 'true' : undefined}
          onClick={() => carousel.current?.goTo(index)}
        />)}
      </div>
      <h2 className="layout-stage-title" aria-live="polite">{layouts[active].title}</h2>
    </div>
  </section>;
}
