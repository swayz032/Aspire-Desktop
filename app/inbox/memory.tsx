import React from 'react';
import { Redirect } from 'expo-router';
import { Platform } from 'react-native';
import { InboxMemoryPage } from '@/components/inbox-hub/InboxMemoryPage';

export default function InboxMemoryScreen() {
  if (Platform.OS !== 'web') return <Redirect href="/(tabs)/inbox"/>;
  return (
    <div style={{ width: '100%', height: '100dvh', overflowY: 'auto', scrollbarWidth: 'none' }}>
      <InboxMemoryPage/>
    </div>
  );
}
