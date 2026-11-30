import React, { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
export function RotatingFinanceWorkspace({
  intelligence,
  front,
  back,
  onSettled,
}: {
  intelligence: boolean;
  front: React.ReactNode;
  back: React.ReactNode;
  onSettled: () => void;
}) {
  const scene = useRef<HTMLDivElement>(null),
    frontRef = useRef<HTMLDivElement>(null),
    backRef = useRef<HTMLDivElement>(null),
    contentRef = useRef<HTMLDivElement>(null);
  const [geometry, setGeometry] = useState({
    width: 900,
    height: 720,
    backHeight: 880,
  });
  const [moving, setMoving] = useState(false);
  const initialReduced = useReducedMotion();
  const [reduced, setReduced] = useState(!!initialReduced);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    const measure = () => {
      const width = scene.current?.clientWidth || 900;
      const height = Math.max(frontRef.current?.scrollHeight || 0, 600);
      const backHeight = Math.max(
        820,
        Math.min((contentRef.current?.offsetHeight || 820) + 4, 1100),
      );
      setGeometry((old) =>
        old.width === width &&
        old.height === height &&
        old.backHeight === backHeight
          ? old
          : { width, height, backHeight },
      );
    };
    const observer = new ResizeObserver(measure);
    [scene.current, frontRef.current, contentRef.current].forEach(
      (el) => el && observer.observe(el),
    );
    measure();
    return () => observer.disconnect();
  }, []);
  const depth = geometry.width / 2;
  return (
    <div
      ref={scene}
      className="finance-cube-scene"
      data-face={intelligence ? "intelligence" : "stories"}
      data-transitioning={moving}
      style={{
        perspective: Math.max(1600, geometry.width * 2.5),
        height: intelligence
          ? Math.max(geometry.height, geometry.backHeight)
          : geometry.height,
      }}
    >
      <motion.div
        className="finance-cube"
        style={{ z: -depth, transformStyle: "preserve-3d" }}
        initial={false}
        animate={{ rotateY: intelligence ? -90 : 0 }}
        transition={{
          duration: reduced ? 0 : 0.7,
          ease: [0.22, 0.68, 0.18, 1],
        }}
        onAnimationStart={() => setMoving(true)}
        onAnimationComplete={() => {
          setMoving(false);
          onSettled();
        }}
      >
        <div
          className="finance-cube-face"
          data-cube-face="stories"
          inert={intelligence || moving}
          aria-hidden={intelligence || moving}
          style={{ transform: `translateZ(${depth}px)`, height: "100%" }}
        >
          <div ref={frontRef}>{front}</div>
        </div>
        <div
          ref={backRef}
          className="finance-cube-face finance-cube-back"
          data-cube-face="intelligence"
          inert={!intelligence || moving}
          aria-hidden={!intelligence || moving}
          style={{ transform: `rotateY(90deg) translateZ(${depth}px)` }}
        >
          <div className="finance-face-scroll">
            <div className="finance-back-content" ref={contentRef}>
              {back}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
