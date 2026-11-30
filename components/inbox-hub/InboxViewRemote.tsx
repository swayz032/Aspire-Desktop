import React, { useLayoutEffect, useRef, useState } from 'react';
import { ChevronUp } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface InboxView<T extends string> {
  id: T;
  label: string;
  Icon: LucideIcon;
}

export function CollapsibleInboxViewRemote<T extends string>({ views, active, label, prefix, panelId, onChange }: {
  views: readonly InboxView<T>[];
  active: T;
  label: string;
  prefix: string;
  panelId: (id: T) => string;
  onChange: (id: T) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const restoringFocus = useRef(false);
  const current = views.find(view => view.id === active);
  const railId = `${prefix}-views`;

  useLayoutEffect(() => {
    if (!restoringFocus.current) return;
    restoringFocus.current = false;
    if (expanded) root.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus({ preventScroll: true });
    else trigger.current?.focus({ preventScroll: true });
  }, [expanded]);

  if (!current) return null;
  return <div className="ih-view-picker" ref={root} data-expanded={expanded}>
    <div className="ih-view-picker-tray">
      <div className="ih-view-picker-clip">
        <InboxViewRemote views={views} active={active} label={label} prefix={prefix} panelId={panelId}
          id={railId} columns={2} manualActivation ariaHidden={!expanded} onChange={id => {
            onChange(id);
            if (id === active) return;
            restoringFocus.current = true;
            setExpanded(false);
          }}/>
      </div>
    </div>
    <button ref={trigger} type="button" className="ih-view-picker-trigger" hidden={expanded}
      aria-label={`${label}, ${current.label}`} aria-expanded={false} aria-controls={railId}
      onClick={() => {
        restoringFocus.current = true;
        setExpanded(true);
      }}>
      <current.Icon size={18} aria-hidden="true"/><span>{current.label}</span>
      <ChevronUp size={14} aria-hidden="true"/>
    </button>
  </div>;
}

export function InboxViewRemote<T extends string>({ views, active, label, prefix, panelId, onChange, id, columns = 1, manualActivation, ariaHidden }: {
  views: readonly InboxView<T>[];
  active: T;
  label: string;
  prefix: string;
  panelId: (id: T) => string;
  onChange: (id: T, index: number) => void;
  id?: string;
  columns?: number;
  manualActivation?: boolean;
  ariaHidden?: boolean;
}) {
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  return <div id={id} className="ih-view-tabs" role="tablist" aria-label={label} aria-hidden={ariaHidden}>
    {views.map(({ id, label: title, Icon }, index) => <button
      key={id} id={`${prefix}-${id}`} ref={element => { tabs.current[index] = element; }}
      role="tab" type="button" aria-controls={panelId(id)}
      aria-selected={id === active} tabIndex={id === active ? 0 : -1}
      onClick={() => onChange(id, index)}
      onKeyDown={event => {
        const delta = { ArrowDown: columns, ArrowRight: 1, ArrowUp: -columns, ArrowLeft: -1 }[event.key];
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? views.length - 1
          : delta === undefined ? null : (index + delta + views.length) % views.length;
        if (next === null) return;
        event.preventDefault();
        if (!manualActivation) onChange(views[next].id, next);
        tabs.current[next]?.focus();
      }}
    ><Icon size={19} aria-hidden="true"/><span>{title}</span></button>)}
  </div>;
}
