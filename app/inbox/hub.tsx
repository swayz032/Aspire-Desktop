import React from 'react';
import { Redirect } from 'expo-router';
import { Platform } from 'react-native';
import InboxHubPreview from '@/components/inbox-hub/InboxHubPreview';

export default function InboxHubScreen() {
  if (Platform.OS !== 'web') return <Redirect href="/(tabs)/inbox"/>;
  return (
    <div style={{ width: '100%', height: '100dvh', overflowY: 'auto', scrollbarWidth: 'none' }}>
      <InboxHubPreview emailHref="/inbox/email"/>
    </div>
  );
}
