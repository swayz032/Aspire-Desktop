import React from 'react';
import { ServiceHubShell } from '@/components/service-hub/ServiceHubShell';
import { BusinessCanvas } from '@/components/service-hub/business/BusinessCanvas';

export default function ServiceHubBusiness() {
  return (
    <ServiceHubShell>
      <BusinessCanvas />
    </ServiceHubShell>
  );
}
