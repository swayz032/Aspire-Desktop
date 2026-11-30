import React, { useEffect, useState } from 'react';

export function CallMicrophone({ getLevel, muted }: { getLevel: () => number; muted: boolean }) {
  const [level, setLevel] = useState(0);
  const [waitingForSignal, setWaitingForSignal] = useState(false);

  useEffect(() => {
    setLevel(0);
    setWaitingForSignal(false);
    if (muted) return;
    const started = Date.now();
    let detected = false;
    const timer = window.setInterval(() => {
      const level = Math.min(1, Math.max(0, getLevel()));
      detected ||= level > .02;
      setLevel(Math.round(level * 20) / 20);
      setWaitingForSignal(!detected && Date.now() - started >= 4500);
    }, 125);
    return () => window.clearInterval(timer);
  }, [getLevel, muted]);

  return <div className="ap-call-mic">
    <span aria-hidden="true">Mic level</span>
    <meter aria-label="Microphone input level" min={0} max={1} value={level}/>
    {waitingForSignal && <small role="status">No mic signal yet.</small>}
  </div>;
}
