export const incomingCallStyles = `
.ap-call-dock {
  position: fixed;
  inset: 0;
  box-sizing: border-box;
  margin: 0;
  border: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  overflow: auto;
  overscroll-behavior: contain;
  padding: clamp(10px, 2.5dvh, 26px);
  background: transparent;
}
.ap-call-dock[open] { display: grid; place-items: center; }
.ap-call-dock::backdrop {
  background: #030405eb;
  backdrop-filter: blur(22px) saturate(.45);
  -webkit-backdrop-filter: blur(22px) saturate(.45);
}
.ap-call-phone {
  --call-ink: #f7f9fb;
  --call-muted: #c6d0de;
  --call-screen: #080d16;
  --call-accept: #147745;
  --call-decline: #b8293d;
  width: min(370px, 45dvh, 100%);
  aspect-ratio: 433 / 882;
  position: relative;
  isolation: isolate;
  color: var(--call-ink);
  font: 500 14px/1.3 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  filter: drop-shadow(0 23px 32px #0009);
  pointer-events: auto;
  animation: ap-call-arrive 270ms cubic-bezier(.22,.76,.25,1) both;
}
.ap-call-phone *, .ap-call-phone *::before, .ap-call-phone *::after { box-sizing: border-box; }
.ap-call-chassis { position: absolute; inset: 0; width: 100%; height: 100%; }
.ap-call-screen {
  position: absolute;
  inset: 2.04% 4.16%;
  overflow: hidden;
  border-radius: 12.55% / 5.9%;
  background: var(--call-screen);
  container-type: inline-size;
}
.ap-call-portrait {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 30%;
  transform: scale(1.07);
  filter: blur(8px) saturate(.68) brightness(.74);
}
.ap-call-scrim {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(180deg, #090b12ba 0%, #11141e10 22%, #11141e42 44%, #0a0d18cf 70%, #080b12 100%),
    radial-gradient(ellipse at 50% 36%, transparent 10%, #0b0d19a6 78%);
}
.ap-call-status {
  position: absolute;
  inset-block-start: 5%;
  inset-inline-start: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 7px;
  border-radius: 100px;
  margin: 0;
  padding: 5px 10px;
  white-space: nowrap;
  font-size: 12px;
  color: var(--call-ink);
  background: #0a121dd9;
  border: 1px solid #e1ecff2b;
}
.ap-call-status span { width: 6px; height: 6px; border-radius: 50%; background: #68e3a6; }
.ap-call-phone button { color: inherit; font: inherit; cursor: pointer; }
.ap-call-phone button:focus-visible { outline: 2px solid #a5ceff; outline-offset: 3px; }
.ap-call-details {
  position: absolute;
  inset-inline: 7%;
  inset-block-end: 7%;
  display: grid;
  gap: clamp(10px, 5cqw, 15px);
  text-align: center;
}
.ap-call-identity h2 {
  margin: 0;
  font-size: clamp(29px, 18cqw, 56px);
  line-height: 1;
  letter-spacing: -.052em;
  font-weight: 690;
  overflow-wrap: anywhere;
  text-shadow: 0 2px 18px #000a;
}
.ap-call-role { margin: 5px 0 0; color: var(--call-muted); line-height: 1.2; }
.ap-call-duration { display:block; margin-top:12px; color:#e3e9f1; font-size:16px; font-variant-numeric:tabular-nums; }
.ap-call-phone[data-phase="active"] .ap-call-details { gap:clamp(12px,6cqw,24px); }
.ap-call-phone[data-phase="active"] .ap-call-status { background:#101822dd; }
.ap-call-mic { display:grid;gap:5px;width:min(100%,220px);justify-self:center;text-align:left;color:#d9e2f0;font-size:12px; }
.ap-call-mic meter { width:100%;height:8px;accent-color:#68e3a6; }
.ap-call-mic small { color:#f0dbc0;font-size:11px;line-height:1.25; }
.ap-call-actions { display: flex; justify-content: space-evenly; gap: 12px; }
.ap-call-actions button {
  display: grid;
  justify-items: center;
  gap: 5px;
  padding: 0 3px;
  border: 0;
  border-radius: 12px;
  background: none;
  font-size: 13px;
}
.ap-call-actions button > span {
  display: grid;
  place-items: center;
  width: clamp(40px, 22cqw, 59px);
  aspect-ratio: 1;
  border-radius: 50%;
  border: 1px solid #ffffff2b;
  box-shadow: inset 0 1px 0 #ffffff24, 0 5px 12px #0004;
  transition: filter .15s ease;
}
.ap-call-actions button:hover > span { filter: brightness(1.23); }
.ap-call-decline > span { background: var(--call-decline); }
.ap-call-accept > span { background: var(--call-accept); }
.ap-call-mute > span { background:#c0c8df29; }
.ap-call-mute[aria-pressed="true"] > span { background:#e5eaf1; color:#101723; }
.ap-call-end > span { background:#c7273e; }
.ap-call-bottom {
  position: absolute;
  inset-block-end: 2%;
  inset-inline: 35%;
  height: 3px;
  border-radius: 10px;
  background: #d9e5f578;
}
@keyframes ap-call-arrive {
  from { opacity: 0; transform: translateY(11px) scale(.984); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@media (max-height: 600px) {
  .ap-call-dock { padding: 8px 16px; }
  .ap-call-phone { width: min(265px, 46dvh, 100%); }
  .ap-call-details { gap: 7px; }
  .ap-call-status { font-size: 11px; }
  .ap-call-phone[data-phase="active"] .ap-call-details { gap:7px; }
  .ap-call-mic { gap:3px;font-size:11px; }
}
@media (prefers-reduced-motion: reduce) {
  .ap-call-phone { animation: none; }
  .ap-call-actions button > span { transition: none; }
}
`;
