import React, { useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { Mic, Video } from 'lucide-react';
import { aspireDockGlass } from '@/components/ui/3d-frosted-glass-dock.web';
import { resolvePublicAssetUrl } from '@/lib/publicAssetUrl';
import { AvaDeskPanel, type AvaDepthSession } from './AvaDeskPanel';

const styles = `
.depth-ava-stage { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; }
.depth-ava-card {
  position: relative;
  width: min(69vw, 1120px);
  aspect-ratio: 1.65;
  max-height: min(68dvh, calc(100dvh - 210px));
  min-width: 0;
  isolation: isolate;
  pointer-events: auto;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  border-radius: 30px;
  color: #f6f7fa;
  font-family: system-ui, sans-serif;
  box-shadow: 0 32px 64px -18px #0b0c1285, 0 12px 28px -10px #0b0c125e;
  backdrop-filter: blur(19px) saturate(.75);
  -webkit-backdrop-filter: blur(19px) saturate(.75);
  transition: transform 320ms cubic-bezier(.22,1,.36,1);
}
.depth-ava-card[data-tilting] { transform: perspective(1300px) rotateX(var(--depth-pitch, 0deg)) rotateY(var(--depth-yaw, 0deg)); }
.depth-ava-card *::selection { background: transparent; }
.depth-ava-surface {
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  overflow: hidden;
  pointer-events: none;
  background: linear-gradient(153deg, #3f40486e, #21212776 43%, #17191e82);
}
.depth-ava-surface::after {
  content: '';
  position: absolute;
  inset: 0;
  border: 1px solid #e9eef837;
  border-radius: inherit;
  background: linear-gradient(157deg, #bbc7d112, transparent 37%), linear-gradient(180deg, #24263014, #12141b29);
  box-shadow: inset 0 1px 0 #eaf0fa25, inset 0 -1px 0 #98b3db25;
}
.depth-ava-content {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.depth-ava-presence { position: relative; top: -30px; flex: none; width: min(90%, 650px); aspect-ratio: 16/9; max-height: min(73%, calc(100% - 108px)); }
.depth-ava-presence[data-video="true"] { width: min(82%, 760px); }
.depth-ava-orb {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
}
.depth-ava-orb[data-fallback="true"] { mix-blend-mode: screen; }
.depth-ava-video { position: absolute; inset: 0; overflow: hidden; border-radius: 12px; }
.depth-ava-video[data-cutout="true"] { border-radius: 0; }
.depth-ava-controls { position: absolute; bottom: 32px; left: 8px; right: 8px; display: flex; justify-content: center; gap: 10px; }
.depth-ava-control {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 168px;
  min-height: 46px;
  padding: 0 clamp(10px, 2vw, 22px);
  border: 1px solid ${aspireDockGlass.border};
  border-radius: 24px;
  background: ${aspireDockGlass.background};
  box-shadow: ${aspireDockGlass.shadow};
  color: #f6f7fa;
  font: 600 14px system-ui, sans-serif;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 160ms;
}
.depth-ava-control svg { flex: none; }
.depth-ava-control:hover:enabled { border-color: #dce4f280; }
.depth-ava-control:focus-visible { outline: 2px solid #8abaff; outline-offset: 3px; }
.depth-ava-control:disabled { opacity: .55; cursor: default; }
.depth-ava-feedback { position: absolute; bottom: calc(100% + 7px); left: 0; right: 0; text-align: center; margin: 0; font-size: 12px; color: #e0e4ec; }
@media (max-width: 760px) {
  .depth-ava-card { width: calc(100vw - 82px); height: min(50dvh, calc(100dvh - 175px)); aspect-ratio: auto; }
  .depth-ava-presence { width: 116%; }
  .depth-ava-controls { bottom: 28px; }
  .depth-ava-control { min-width: 0; gap: 5px; font-size: 12px; }
}
@media (max-width: 365px) {
  .depth-ava-control svg { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .depth-ava-card { transition: none; --depth-pitch: 0deg !important; --depth-yaw: 0deg !important; }
  .depth-ava-card[data-tilting] { transform: none; }
}
`;

function WorkstationContent({ session }: { session: AvaDepthSession }) {
  const [orbFallback, setOrbFallback] = useState(false);

  return (
    <div className="depth-ava-stage">
      <style>{styles}</style>
      <section
        className="depth-ava-card"
        data-testid="depth-ava-workstation"
        aria-label="Ava"
        onDragStart={event => event.preventDefault()}
        onPointerMove={event => {
          const card = event.currentTarget;
          if (event.pointerType !== 'mouse') return;
          const bounds = card.getBoundingClientRect();
          const x = (event.clientX - bounds.left) / bounds.width - 0.5;
          const y = (event.clientY - bounds.top) / bounds.height - 0.5;
          card.dataset.tilting = '';
          card.style.setProperty('--depth-pitch', `${(-y * 4).toFixed(2)}deg`);
          card.style.setProperty('--depth-yaw', `${(x * 5).toFixed(2)}deg`);
        }}
        onPointerLeave={event => {
          delete event.currentTarget.dataset.tilting;
          event.currentTarget.style.removeProperty('--depth-pitch');
          event.currentTarget.style.removeProperty('--depth-yaw');
        }}
      >
        <div className="depth-ava-surface" aria-hidden="true" />
        <div className="depth-ava-content">
          <div className="depth-ava-presence" data-video={session.videoState === 'connected'}>
            {session.videoFrame && <div className="depth-ava-video" data-cutout={session.videoCutout}>{session.videoFrame}</div>}
            {session.videoState !== 'connected' && (
              <video className="depth-ava-orb" data-testid="depth-ava-orb" data-fallback={orbFallback}
                src={resolvePublicAssetUrl(orbFallback ? 'ava-orb.mp4' : 'ava-orb-depth-alpha.webm')}
                onError={() => setOrbFallback(true)} autoPlay muted loop playsInline draggable={false} aria-hidden="true" />
            )}
          </div>
          <div className="depth-ava-controls">
            <button className="depth-ava-control" type="button" disabled={session.voiceStarting || session.videoState !== 'idle'} onClick={session.onTalk}>
              <Mic size={16} aria-hidden="true" />
              {session.voiceActive ? 'End Voice' : 'Voice with Ava'}
            </button>
            <button className="depth-ava-control" type="button" disabled={session.voiceStarting || session.voiceActive} onClick={session.onVideo}>
              <Video size={16} aria-hidden="true" />
              {session.videoState === 'connected' ? 'End Video' : session.videoState === 'connecting' ? 'Cancel Video' : 'Video with Ava'}
            </button>
            {session.feedback && <p className="depth-ava-feedback" role="status">{session.feedback}</p>}
          </div>
        </div>
      </section>
    </div>
  );
}

export default function DepthAvaWorkstation() {
  const focused = useIsFocused();
  return focused ? <AvaDeskPanel renderDepth={session => <WorkstationContent session={session} />} /> : null;
}
