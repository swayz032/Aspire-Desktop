import React from 'react';
import { ComingSoonStub } from '@/components/service-hub/ComingSoonStub';

/**
 * Native fallback. The Service Hub Overview is designed for the desktop web
 * target (ServiceOverview.web.tsx); native keeps the prior stub.
 */
export function ServiceOverview() {
  return (
    <ComingSoonStub
      title="Overview"
      subtitle="Office health, active work, approvals, receipts, and Tim's recommendations."
      icon="grid-outline"
    />
  );
}
