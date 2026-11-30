import React, { type PropsWithChildren } from 'react';
import { Image, StyleSheet, View } from 'react-native';

export function AspireDepthScene({ photo, children }: PropsWithChildren<{ photo: number }>) {
  return (
    <>
      <Image source={photo} resizeMode="cover" accessible={false} style={styles.photo} />
      {children}
    </>
  );
}

export function AspireGlassLayer({ radius = 24, workstation = false }: { radius?: number; workstation?: boolean }) {
  return <View pointerEvents="none" style={[styles.glass, workstation && styles.workstation, StyleSheet.absoluteFill, { borderRadius: radius }]} />;
}

const styles = StyleSheet.create({
  photo: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  glass: {
    backgroundColor: 'rgba(20, 22, 27, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    borderRadius: 24,
  },
  workstation: { backgroundColor: 'rgba(30, 32, 37, 0.93)' },
});
