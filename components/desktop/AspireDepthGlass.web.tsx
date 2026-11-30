import React, { type PropsWithChildren } from 'react';
import { Asset } from 'expo-asset';
import { GlassScene, GlassSurface } from 'glassy-liquid/react';

export function AspireDepthScene({ photo, children }: PropsWithChildren<{ photo: number }>) {
  const src = Asset.fromModule(photo).uri;
  return (
    <GlassScene
      src={src}
      data-testid="aspire-depth-office-background"
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: '#141414',
        backgroundImage: src ? `url("${src}")` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {children}
    </GlassScene>
  );
}

export function AspireGlassLayer({ radius = 24, workstation = false }: { radius?: number; workstation?: boolean }) {
  return <GlassSurface
    aria-hidden="true"
    material="regular"
    appearance="dark"
    radius={radius}
    refraction={workstation ? 14 : 21}
    bezel={workstation ? 16 : 11}
    blur={workstation ? 13 : 7}
    dispersion={0.06}
    specular={0.85}
    tint={workstation ? 'rgba(30, 32, 37, 0.50)' : 'rgba(23, 25, 31, 0.32)'}
    style={{ position: 'absolute', inset: 0, display: 'block', pointerEvents: 'none' }}
  />;
}
