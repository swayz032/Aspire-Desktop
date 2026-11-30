import React, { useMemo } from 'react';
import { Archive, ChartNoAxesCombined, CircleUserRound, House, Mail, Phone, Store, Users, Workflow, Wrench, type LucideIcon } from 'lucide-react';
import GlassDock from '@/components/ui/3d-frosted-glass-dock.web';
import type { DepthDockProps } from './AspireDepthDock';

const icons: Record<string, LucideIcon> = {
  home: House,
  inbox: Mail,
  calls: Phone,
  service: Wrench,
  finance: ChartNoAxesCombined,
  profile: CircleUserRound,
  team: Users,
  connect: Workflow,
  'office-memory': Archive,
  'office-store': Store,
};

export default function AspireDepthDock({ items, activeId }: DepthDockProps) {
  const tiles = useMemo(() => items.map(item => {
    const Icon = icons[item.id] ?? House;
    return { ...item, icon: <Icon strokeWidth={1.85} /> };
  }), [items]);
  return <GlassDock items={tiles} activeAppId={activeId} />;
}
