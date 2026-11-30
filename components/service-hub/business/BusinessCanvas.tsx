import React from 'react';
import { ComingSoonStub } from '@/components/service-hub/ComingSoonStub';

/**
 * Native fallback. The Magic Canvas page is built for the desktop web target
 * (BusinessCanvas.web.tsx); native keeps a stub, matching the Service Hub Overview.
 */
export function BusinessCanvas() {
  return (
    <ComingSoonStub
      title="How is my business running?"
      subtitle="Your jobs, schedule and crews on one living canvas."
      icon="map-outline"
    />
  );
}
