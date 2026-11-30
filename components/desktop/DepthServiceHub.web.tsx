import React, { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, BriefcaseBusiness, CalendarCheck, ChevronRight, MessageCircle, Mic, TrendingUp, TriangleAlert, Video } from 'lucide-react';
import { useRouter } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { TIM_VIDEO_FRAME_SRC, useTimDepthVideo } from '@/hooks/useTimDepthVideo.web';
import { depthServiceStyles } from './depthServiceStyles';


const jobStatuses = [
  { name: 'In progress', count: 21, color: 'var(--tim-orange-highlight)', shade: 'var(--tim-orange)', side: '#773014' },
  { name: 'Scheduled', count: 15, color: '#b084ff', shade: '#7843f0', side: '#432497' },
  { name: 'Completed', count: 8, color: '#43f0bd', shade: '#00ad89', side: '#005b4b' },
  { name: 'On hold', count: 4, color: '#ff7897', shade: '#e82f62', side: '#801b3c' },
];
const jobTotal = jobStatuses.reduce((sum, job) => sum + job.count, 0);
const jobMetrics = [
  { label: 'Active jobs', value: jobTotal - jobStatuses[2].count, icon: BriefcaseBusiness, color: 'amber' },
  { label: 'Scheduled today', value: 26, icon: CalendarCheck, color: 'violet' },
  { label: 'Urgent jobs', value: 7, icon: TriangleAlert, color: 'ruby' },
];
const leadPoints = [
  { label: 'May 12', value: 18 }, { label: 'May 16', value: 28 }, { label: 'May 20', value: 24 },
  { label: 'May 25', value: 35 }, { label: 'May 30', value: 29 }, { label: 'Jun 4', value: 48 }, { label: 'Jun 9', value: 68 },
];
const marketingMetrics = [
  { label: 'Leads', value: leadPoints.reduce((sum, point) => sum + point.value, 0) },
  { label: 'Budget', value: '$3,450' },
  { label: 'Conversion rate', value: '5.23%' },
  { label: 'Cost per click', value: '$0.72' },
];
const conversationModes = [
  { label: 'Voice with Tim', icon: Mic },
  { label: 'Video with Tim', icon: Video },
  { label: 'Chat with Tim', icon: MessageCircle },
] as const;

function JobsPanel({ viewJobs }: { viewJobs: () => void }) {
  const ringId = useId();
  const [selected, setSelected] = useState<number | null>(null);
  const circumference = 2 * Math.PI * 51;
  let offset = 0;
  const segments = jobStatuses.map(item => {
    const length = item.count / jobTotal * circumference;
    const arc = { ...item, offset: -offset, dash: `${length - 3.5} ${circumference}` };
    offset += length;
    return arc;
  });

  return <section className="depth-service-panel depth-service-jobs" aria-label="Job metrics">
    <header><h2><BriefcaseBusiness size={17} /> Job metrics</h2><button type="button" onClick={viewJobs}>View jobs <ChevronRight size={14} /></button></header>
    <div className="depth-service-job-metrics">
      {jobMetrics.map(({ label, value, icon: Icon, color }) => <div key={label}>
        <span className="depth-service-metric-icon" data-color={color}><Icon size={16} /></span>
        <div><strong>{value}</strong><span>{label}</span></div>
      </div>)}
    </div>
    <h3>Jobs by status</h3>
    <div className="depth-service-status">
      <div className="depth-service-donut">
        <svg viewBox="0 0 124 124" aria-hidden="true">
          <defs>{jobStatuses.map((item, index) => <linearGradient key={item.name} id={`${ringId}-${index}`} x2="1" y2="1">
            <stop stopColor={item.color} /><stop offset="1" stopColor={item.shade} />
          </linearGradient>)}</defs>
          <ellipse cx="62" cy="107" rx="46" ry="9" fill="#090609" opacity=".53" />
          <g transform="translate(0 15) scale(1 .84) rotate(-90 62 62)" data-surface="extrusion">
            {segments.map((item, index) => <circle key={item.name} cx="62" cy="62" r="51" fill="none" stroke={item.side}
              strokeWidth={selected === index ? 16 : 14} strokeDasharray={item.dash} strokeDashoffset={item.offset}
              opacity={selected === null || selected === index ? 1 : .73} />)}
          </g>
          <g transform="translate(0 5) scale(1 .84) rotate(-90 62 62)" data-surface="face">
            {segments.map((item, index) => <circle key={item.name} cx="62" cy="62" r="51" fill="none" stroke={`url(#${ringId}-${index})`}
              strokeWidth={selected === index ? 16 : 14} strokeDasharray={item.dash} strokeDashoffset={item.offset}
              opacity={selected === null || selected === index ? 1 : .73} />)}
          </g>
        </svg>
        <div aria-live="polite">
          <strong>{selected === null ? jobTotal : jobStatuses[selected].count}</strong>
          <span>{selected === null ? 'Tracked jobs' : jobStatuses[selected].name}</span>
        </div>
      </div>
      <div className="depth-service-status-key" aria-label="Filter chart by job status">
        {jobStatuses.map((item, index) => <button key={item.name} type="button" aria-pressed={selected === index}
          onClick={() => setSelected(selected === index ? null : index)}>
          <i aria-hidden="true" style={{ backgroundColor: item.color, boxShadow: `0 0 9px color-mix(in srgb, ${item.color} 45%, transparent)` }} />
          <span>{item.name}</span><strong>{item.count}</strong><small>{Math.round(item.count / jobTotal * 100)}%</small>
        </button>)}
      </div>
    </div>
  </section>;
}

function MarketingPanel({ viewMarketing }: { viewMarketing: () => void }) {
  const gradient = useId();
  const [selected, setSelected] = useState(leadPoints.length - 1);
  const x = (index: number) => 12 + index * 76;
  const y = (value: number) => 110 - value / 80 * 100;
  const path = leadPoints.reduce((result, point, index) => {
    if (!index) return `M ${x(index)} ${y(point.value)}`;
    const midpoint = x(index) - 38;
    return `${result} C ${midpoint} ${y(leadPoints[index - 1].value)} ${midpoint} ${y(point.value)} ${x(index)} ${y(point.value)}`;
  }, '');

  return <section className="depth-service-panel depth-service-marketing" aria-label="Marketing metrics">
    <header><h2><TrendingUp size={18} /> Marketing metrics</h2><button type="button" onClick={viewMarketing}>Google Ads <ChevronRight size={14} /></button></header>
    <div className="depth-service-marketing-metrics">
      {marketingMetrics.map(item => <div key={item.label}><span>{item.label}</span><strong>{item.value}</strong></div>)}
    </div>
    <div className="depth-service-trend-title"><h3>Leads over time</h3>
      <span aria-live="polite"><strong>{leadPoints[selected].value} leads</strong> · {leadPoints[selected].label}</span></div>
    <div className="depth-service-trend">
      <div className="depth-service-axis" aria-hidden="true"><span>80</span><span>40</span><span>0</span></div>
      <div className="depth-service-plot">
        <svg viewBox="0 0 480 120" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id={gradient} x2="0" y2="1"><stop stopColor="var(--tim-orange)" stopOpacity=".6" /><stop offset="1" stopColor="var(--tim-orange-deep)" stopOpacity=".025" /></linearGradient></defs>
          {[10, 60, 110].map(line => <path key={line} d={`M 0 ${line} H 480`} stroke="#ffc99637" strokeDasharray="3 4" />)}
          <path d={`${path} V 110 H ${x(0)} Z`} fill={`url(#${gradient})`} />
          <path d={path} fill="none" stroke="var(--tim-orange)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="depth-service-line" />
        </svg>
        {leadPoints.map((point, index) => <button key={point.label} type="button" aria-pressed={index === selected}
          aria-label={`${point.label}, ${point.value} leads`} onClick={() => setSelected(index)}
          style={{ left: `${x(index) / 4.8}%`, top: `${y(point.value) / 1.2}%` }} />)}
      </div>
    </div>
    <div className="depth-service-dates" aria-hidden="true"><span>May 12</span><span>May 20</span><span>May 30</span><span>Jun 9</span></div>
  </section>;
}

export default function DepthServiceHub({ stageActive }: { stageActive: boolean }) {
  const router = useRouter();
  const routeFocused = useIsFocused();
  const active = stageActive && routeFocused;
  const video = useRef<HTMLVideoElement>(null);
  const [assetFailed, setAssetFailed] = useState(false);
  const conversationAvailability = useId();
  const live = useTimDepthVideo(active);
  const videoState = live.state;

  useEffect(() => {
    const orb = video.current;
    if (!orb) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      if (active && videoState !== 'connected' && !preference.matches) void orb.play().catch(() => {});
      else orb.pause();
    };
    update();
    preference.addEventListener('change', update);
    return () => {
      orb.pause();
      preference.removeEventListener('change', update);
    };
  }, [active, videoState]);

  return <div className="depth-service">
    <style>{depthServiceStyles}</style>
    <div className="depth-service-scroll">
      <div className="depth-service-body">
        <section className="depth-service-tim" aria-label="Tim, Service Hub">
          <header><span className="depth-service-avatar" aria-hidden="true">T</span><div><h2>Tim</h2><p>Service Hub Manager</p></div><span className="depth-service-sample">Sample data</span></header>
          <div className="depth-service-orb" data-live={videoState === 'connected'}>
            {live.token && <iframe ref={live.frameRef} title="Live Tim video"
              className="depth-service-live-video" data-connected={videoState === 'connected'}
              src={TIM_VIDEO_FRAME_SRC} allow="microphone; autoplay" onLoad={live.onFrameLoad} />}
            {assetFailed ? <img src="/service-depth/tim-orb.png" alt="" aria-hidden="true" /> :
              <video ref={video} src="/service-depth/tim-orb.webm" poster="/service-depth/tim-orb.png" aria-hidden="true"
                muted playsInline loop preload={stageActive ? 'auto' : 'none'} disablePictureInPicture onError={() => setAssetFailed(true)} />}
          </div>
          <div className="depth-service-conversation" role="group" aria-label="Talk with Tim" aria-describedby={conversationAvailability}>
            {conversationModes.map(({ label, icon: Icon }) => label === 'Video with Tim' ?
              <button key={label} type="button" aria-pressed={videoState === 'connected'} onClick={() => void live.toggle()}>
                <Icon size={19} /> {videoState === 'connecting' ? 'Cancel video' : videoState === 'connected' ? 'End video' : label}
              </button> :
              <button key={label} type="button" disabled><Icon size={19} /> {label}</button>)}
          </div>
          <p id={conversationAvailability} className="depth-service-availability" role="status">
            {live.error ?? (videoState === 'connecting' ? 'Connecting to Tim…' : videoState === 'connected' ? 'Tim is live' :
              'Video with Tim is available. Voice and chat are awaiting setup.')}
          </p>
        </section>
        <div className="depth-service-right">
          <JobsPanel viewJobs={() => router.push('/service-hub/jobs')} />
          <MarketingPanel viewMarketing={() => router.push('/service-hub/marketing')} />
        </div>
      </div>
    </div>
    <footer><button type="button" className="depth-service-enter" onClick={() => router.push('/service-hub')}>
      <ArrowUpRight size={20} /> Enter Service Hub
    </button></footer>
  </div>;
}
