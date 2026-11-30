import React from 'react';
import { ServiceHubShell } from '@/components/service-hub/ServiceHubShell';
import { ServiceOverview } from '@/components/service-hub/overview/ServiceOverview';

export default function ServiceHubOverview() {
  return (
    <ServiceHubShell>
      <ServiceOverview />
    </ServiceHubShell>
  );
}
