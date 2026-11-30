import React from 'react';
import { Platform, Text, View } from 'react-native';
import EmailWorkspace from '@/components/email-canvas/EmailWorkspace';

/** Reviewable email layout; deliberately does not initialize providers or send mail. */
export default function EmailCanvasPreview() {
  if (Platform.OS !== 'web') return <View><Text>The Email canvas preview is available on desktop web.</Text></View>;
  return <EmailWorkspace hubHref="/inbox/hub" emailSource="sample"/>;
}
