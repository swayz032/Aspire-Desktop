import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

type Zone = readonly [left: number, top: number, width: number, height: number];
export type SceneEnvironment = {
  id: string;
  asset: { id: string; src: string; provenance: 'generated-sample' | 'authorized-photo' } | null;
  anchor: string;
  safeZones: Readonly<Record<string, Zone>>;
  noText: readonly Zone[];
  light: string;
  depth: string;
  overlay: string;
  foreground: string;
  transitionMs: number;
  reducedMotion: 'instant';
};
export type SceneFrame<T> = { environment: SceneEnvironment; value: T };

const decoded = new Set<string>();
const pending = new Map<string, Promise<boolean>>();

function prepare(src: string) {
  if (decoded.has(src)) return Promise.resolve(true);
  const existing = pending.get(src);
  if (existing) return existing;
  const request = new Promise<boolean>(resolve => {
    const image = new Image();
    const timeout = window.setTimeout(() => finish(false), 2400);
    function finish(success: boolean) {
      window.clearTimeout(timeout);
      image.onload = image.onerror = null;
      resolve(success);
    }
    image.onerror = () => finish(false);
    image.onload = () => {
      if (typeof image.decode !== 'function') finish(true);
      else void image.decode().then(() => finish(true), () => finish(false));
    };
    image.src = src;
  }).then(success => {
    pending.delete(src);
    if (success) decoded.add(src);
    return success;
  });
  pending.set(src, request);
  return request;
}

export function useSceneFrame<T>(requested: SceneFrame<T>) {
  const src = requested.environment.asset?.src;
  const ready = !src || decoded.has(src);
  const [previous, setPrevious] = useState<SceneFrame<T>>(() => ready ? requested :
    { ...requested, environment: { ...requested.environment, asset: null } });

  useEffect(() => {
    if (!src || decoded.has(src)) {
      setPrevious(requested);
      return;
    }
    let active = true;
    void prepare(src).then(success => {
      if (active) setPrevious(success ? requested : {
        ...requested, environment: { ...requested.environment, asset: null },
      });
    });
    return () => { active = false; };
  }, [src, requested]);

  return ready ? requested : previous;
}

export function SceneSurface({ environment, children }: { environment: SceneEnvironment; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const { asset, anchor, overlay, id, transitionMs, foreground } = environment;
  return <div className="aspire-scene-surface" data-scene={id} data-background={asset?.id ?? 'graphite'}
    style={{ isolation: 'isolate', position: 'relative', background: '#0d0d0f', color: foreground, minWidth: 0 }}>
    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: -1, overflow: 'hidden', pointerEvents: 'none' }}>
      <AnimatePresence initial={false}>
        <motion.div key={asset?.id ?? 'graphite'} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : transitionMs / 1000 }}
          style={{ position: 'absolute', inset: 0, backgroundColor: '#0d0d0f',
            backgroundImage: asset ? overlay + ', url("' + asset.src + '")' : overlay,
            backgroundSize: 'cover', backgroundPosition: anchor }} />
      </AnimatePresence>
    </div>
    {children}
  </div>;
}
