import React from 'react';
import { Platform, Text, View } from 'react-native';
import OfficeMessagesWorkspace from '@/components/office-messages/OfficeMessagesWorkspace';

export default function OfficeMessagesPreview() {
  if (Platform.OS !== 'web') return <View><Text>The Office messages preview is available on the web.</Text></View>;
  return <OfficeMessagesWorkspace hubHref="/inbox/hub"/>;
}
