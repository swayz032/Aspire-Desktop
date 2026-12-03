/**
 * Creative Director Lab route — DEV ONLY. Hidden unless EXPO_PUBLIC_CREATIVE_LAB=true (local .env.local).
 */
import React from 'react';
import { Text, View } from 'react-native';
import { ServiceHubShell } from '@/components/service-hub/ServiceHubShell';
import { CreativeLab } from '@/components/service-hub/business/CreativeLab';

export default function CreativeLabRoute() {
  if (process.env.EXPO_PUBLIC_CREATIVE_LAB !== 'true') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#08080a' }}>
        <Text style={{ color: '#8e8e93' }}>Not available.</Text>
      </View>
    );
  }
  return (
    <ServiceHubShell>
      <CreativeLab />
    </ServiceHubShell>
  );
}
