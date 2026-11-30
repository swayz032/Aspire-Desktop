import React from 'react';
import { Platform, Text, View } from 'react-native';
import InboxHubPreview from '@/components/inbox-hub/InboxHubPreview';

/** Isolated layout preview; does not send messages or modify mailbox data. */
export default function InboxHubLayoutPreview() {
  if (Platform.OS !== 'web') return <View><Text>The Inbox Hub layout preview is available on desktop web.</Text></View>;
  return <InboxHubPreview />;
}
