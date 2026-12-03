import React, { useEffect, useRef, useState, type HTMLAttributes } from 'react';

export interface GalleryItem {
  common: string;
  binomial: string;
  photo: {
    url: string;
    text: string;
    pos?: string;
    by: string;
  };
}

interface CircularGalleryProps extends HTMLAttributes<HTMLDivElement> {
  items: GalleryItem[];
  radius?: number;
  autoRotateSpeed?: number;
  activeIndex?: number;
  arcAngle?: number;
  onItemSelect?: (index: number) => void;
  flat?: boolean;
}

const styles = `
.circular-gallery{position:relative;width:100%;height:100%;perspective:2000px}
.circular-gallery-ring{position:relative;width:100%;height:100%;transform-style:preserve-3d}
.circular-gallery-item{position:absolute;left:50%;top:50%;width:var(--circular-card-width,300px);
  height:var(--circular-card-height,400px);translate:-50% -50%;backface-visibility:hidden}
.circular-gallery-card{position:relative;display:block;width:100%;height:100%;text-align:left;
  color:white;background:#252428;padding:0;border:1px solid #ffffff23;overflow:hidden;border-radius:12px;
  box-shadow:0 14px 30px #0007}
.circular-gallery-card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.circular-gallery-caption{position:absolute;inset:auto 0 0;padding:28px 14px 14px;
  display:grid;gap:4px;background:linear-gradient(transparent,#080809de)}
.circular-gallery-caption strong{font-size:clamp(17px,1.7vw,25px);letter-spacing:-.025em}
.circular-gallery-caption em{font-size:14px;font-style:normal}
.circular-gallery-caption small{font-size:11px}
.circular-gallery[data-manual] .circular-gallery-item{transition:transform .42s cubic-bezier(.23,1,.32,1),opacity .32s ease}
.circular-gallery[data-flat] .circular-gallery-item:not([data-active]){display:none}
@media(prefers-reduced-motion:reduce){.circular-gallery[data-manual] .circular-gallery-item{transition:none}}
`;

/**
 * Circular Gallery, adapted from the supplied React component.
 * Keeps the perspective, Y rotation, radial placement, and depth fade. A
 * controlled index lets embedded canvases rotate without page scroll or autoplay.
 */
const CircularGallery = React.forwardRef<HTMLDivElement, CircularGalleryProps>(
  ({ items, radius = 600, autoRotateSpeed = 0.02, activeIndex, arcAngle, onItemSelect, flat = false, className, style, ...props }, ref) => {
    const [rotation, setRotation] = useState(0);
    const scrolling = useRef(false);
    const manual = activeIndex !== undefined;
    const length = items.length;
    const step = arcAngle ?? 360 / Math.max(1, length);

    useEffect(() => {
      if (manual || flat) return;
      const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
      let timer: ReturnType<typeof setTimeout>;
      let frame: number;
      const handleScroll = () => {
        if (motion.matches) return;
        scrolling.current = true;
        clearTimeout(timer);
        const travel = document.documentElement.scrollHeight - window.innerHeight;
        setRotation(travel > 0 ? window.scrollY / travel * 360 : 0);
        timer = setTimeout(() => { scrolling.current = false; }, 150);
      };
      const animate = () => {
        if (!motion.matches && !scrolling.current) setRotation(previous => previous + autoRotateSpeed);
        frame = requestAnimationFrame(animate);
      };
      window.addEventListener('scroll', handleScroll, { passive: true });
      frame = requestAnimationFrame(animate);
      return () => {
        window.removeEventListener('scroll', handleScroll);
        clearTimeout(timer);
        cancelAnimationFrame(frame);
        scrolling.current = false;
      };
    }, [manual, flat, autoRotateSpeed]);

    return <div ref={ref} role="region" aria-label="Circular 3D Gallery"
      className={['circular-gallery', className].filter(Boolean).join(' ')}
      style={style} data-manual={manual || undefined} data-flat={flat || undefined} {...props}>
      <style>{styles}</style>
      <div className="circular-gallery-ring"
        style={{ transform: flat ? undefined : manual ? `translateZ(${-radius}px)` : `rotateY(${rotation}deg)` }}>
        {items.map((item, index) => {
          const rawOffset = index - (activeIndex ?? 0);
          const offset = rawOffset - Math.round(rawOffset / length) * length;
          const angle = (manual ? offset : index) * step;
          const relative = ((angle + (manual ? 0 : rotation)) % 360 + 360) % 360;
          const opacity = Math.max(0.3, 1 - Math.min(relative, 360 - relative) / 180);
          const selected = !offset;
          const Card = onItemSelect ? 'button' : 'div';
          return <div key={item.photo.url} className="circular-gallery-item" data-active={selected || undefined}
            style={{ transform: flat ? undefined : `rotateY(${angle}deg) translateZ(${radius}px)`, opacity }}>
            <Card className="circular-gallery-card" type={onItemSelect ? 'button' : undefined}
              tabIndex={manual && !selected ? -1 : undefined}
              onClick={onItemSelect ? () => onItemSelect(index) : undefined}>
              <img src={item.photo.url} alt={item.photo.text} draggable={false} style={{ objectPosition: item.photo.pos ?? 'center' }} />
              <span className="circular-gallery-caption">
                <strong>{item.common}</strong>
                {item.binomial && <em>{item.binomial}</em>}
                {item.photo.by && <small>Photo by {item.photo.by}</small>}
              </span>
            </Card>
          </div>;
        })}
      </div>
    </div>;
  },
);

CircularGallery.displayName = 'CircularGallery';
export { CircularGallery };

