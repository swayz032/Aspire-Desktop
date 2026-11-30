export const depthCockpitStyles = `
.depth-cockpit {
  --stage-width: min(69vw, 1120px);
  --stage-height: min(41.82vw, 68dvh, calc(100dvh - 210px));
  position: absolute; inset: 0; overflow: hidden; isolation: isolate;
  touch-action: pan-y; overscroll-behavior-x: none; user-select: none;
  color: #f1f5ff; font: 14px system-ui, sans-serif;
}
.depth-cockpit:focus { outline: none; }
.depth-cockpit:focus-visible { outline: 2px solid #80b8ff; outline-offset: -4px; }
.depth-cockpit-announcement { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden; }
.depth-cockpit-ava { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
.depth-cockpit-ava[data-active="false"] { visibility: hidden; }
.depth-cockpit-slide {
  position: absolute; left: 50%; top: 50%;
  width: var(--stage-width); height: var(--stage-height);
  border-radius: 28px; isolation: isolate; overflow: hidden;
  transform: translate(-50%, -50%);
  box-shadow: 0 24px 58px #0206116b; pointer-events: auto;
}
.depth-cockpit[data-direction="1"] { --enter-x: 7vw; --enter-yaw: -11deg; }
.depth-cockpit[data-direction="-1"] { --enter-x: -7vw; --enter-yaw: 11deg; }
.depth-cockpit[data-direction]:not([data-direction="0"]) .depth-cockpit-slide[data-active="true"] {
  animation: depth-cockpit-enter .4s cubic-bezier(.22,1,.36,1) both;
}
.depth-cockpit[data-direction]:not([data-direction="0"]) .depth-cockpit-ava[data-active="true"] {
  animation: depth-cockpit-return .4s cubic-bezier(.22,1,.36,1);
}
@keyframes depth-cockpit-enter {
  from { opacity: 0; transform: translate(-50%, -50%) translateX(var(--enter-x)) perspective(1000px) rotateY(var(--enter-yaw)) scale(.97); }
  to { opacity: 1; transform: translate(-50%, -50%); }
}
@keyframes depth-cockpit-return {
  from { transform: translateX(var(--enter-x)); }
  to { transform: none; }
}
.depth-cockpit-slide button { font: inherit; color: inherit; cursor: pointer; }
.depth-cockpit-slide button:focus-visible { outline: 2px solid #80b8ff; outline-offset: -2px; }
.depth-cockpit-content { box-sizing: border-box; display: flex; flex-direction: column; height: 100%; padding: clamp(14px, 2vw, 26px); min-height: 0; }
.depth-week-scroll, .depth-day-agenda { touch-action: pan-y; overscroll-behavior-x: none; }

.depth-cockpit-slide[data-slide="interaction"] {
  width: min(82vw, 1280px);
  height: calc(min(73dvh, calc(100dvh - 172px), 720px) - 66px);
  border-radius: 0;
  box-shadow: none;
  overflow: visible;
  pointer-events: none;
}
.depth-interaction { display: flex; height: 100%; flex-direction: column; align-items: center; gap: clamp(12px,2.2dvh,22px); }
.depth-interaction-track {
  display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); width: 100%; min-height: 0; flex: 1;
  gap: clamp(12px,1.65vw,26px); pointer-events: auto;
}
.depth-cockpit-slide button.depth-interaction-card {
  display: flex; flex-direction: column; justify-content: space-between; align-items: stretch; isolation: isolate; position: relative;
  box-sizing: border-box; min-width: 0; min-height: 0; padding: clamp(16px,2vw,30px);
  border: 1px solid #e8ebf036; border-radius: 20px; overflow: hidden; text-align: left; color: #fff; background: #19181b;
  box-shadow: 0 18px 40px -12px #08080bc9;
  transition: transform .28s cubic-bezier(.22,1,.36,1), border-color .28s ease;
}
.depth-interaction-card img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -2; }
.depth-interaction-card::before {
  position: absolute; inset: 0; content: ''; z-index: -1;
  background: linear-gradient(180deg,#080a0ee8 0%,#1010179c 20%,transparent 49%,transparent 58%,#080a1094 80%,#08090eeb 100%);
}
.depth-interaction-copy { display: flex; flex-direction: column; gap: 8px; }
.depth-interaction-copy strong { font-size: clamp(21px,2.5vw,37px); font-weight: 640; letter-spacing: -.038em; line-height: 1.08; }
.depth-interaction-copy > span { color: #e0e5ed; font-size: clamp(12px,1.06vw,15px); line-height: 1.4; }
.depth-interaction-action { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 13px; font-weight: 650; }
.depth-interaction-arrow {
  display: grid; place-items: center; width: 41px; height: 41px; flex: none; border-radius: 50%;
  background: #fff; color: #17191f; box-shadow: 0 4px 14px #0006; transition: transform .28s ease;
}
.depth-cockpit-slide button.depth-interaction-card:focus-visible { outline: 2px solid #98caff; outline-offset: -4px; }
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .depth-cockpit-slide button.depth-interaction-card:hover { transform: perspective(1000px) translateY(-5px) rotateX(1.2deg); border-color: #d9e7ff88; }
  .depth-interaction-card:hover .depth-interaction-arrow { transform: rotate(10deg); }
}
.depth-interaction-controls { display: flex; justify-content: flex-end; gap: 8px; width: 100%; flex: none; pointer-events: auto; }
.depth-cockpit-slide .depth-interaction-controls button {
  width: 35px; height: 35px; display: grid; place-items: center; padding: 0; border-radius: 50%;
  background: #20232beb; border: 1px solid #dce6ff40; color: #fff;
}
.depth-cockpit-slide .depth-interaction-controls button:disabled { opacity: .5; cursor: default; }
@media (max-width: 760px) {
  .depth-cockpit-slide[data-slide="interaction"] { width: min(92vw, 610px); height: calc(min(69dvh, calc(100dvh - 155px)) - 65px); }
  .depth-interaction-track {
    grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: min(86%, 390px); overflow: auto hidden;
    scroll-snap-type: x mandatory; overscroll-behavior-x: contain; touch-action: pan-x pan-y; scrollbar-width: none;
  }
  .depth-interaction-track::-webkit-scrollbar { display: none; }
  .depth-interaction-card { scroll-snap-align: start; }
  .depth-interaction-controls { width: auto; }
}

.depth-week-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 16px; }
.depth-week-nav { display: flex; align-items: center; gap: 5px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.depth-week-nav button, .depth-day-heading button, .depth-week-example { min-height: 33px; display: inline-grid; place-items: center; padding: 0 8px; border-radius: 8px; border: 1px solid #b5cff327; background: #192332a8; }
.depth-week-nav span { padding: 0 3px; }
.depth-week-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(147px, 23%); flex: 1; min-height: 0; gap: 12px; }
.depth-week-grid, .depth-day-agenda { background: #080e1aaf; border: 1px solid #aac4eb2b; border-radius: 15px; min-height: 0; }
.depth-week-grid { display: flex; flex-direction: column; overflow: hidden; }
.depth-week-days, .depth-week-all-day, .depth-week-timeline { display: grid; grid-template-columns: 49px repeat(7, minmax(0, 1fr)); }
.depth-week-days { border-bottom: 1px solid #a5bfe22e; padding: 5px 0; }
.depth-week-days button { display: grid; gap: 2px; justify-items: center; min-width: 0; margin: 0 2px; padding: 5px 0; border: 0; border-radius: 8px; background: transparent; color: #ced9e9; }
.depth-week-days button strong { font-size: 16px; }
.depth-week-days button[aria-current="date"] { color: #9fc9ff; }
.depth-week-days button[aria-pressed="true"] { color: white; background: #1c4b88; }
.depth-week-scroll { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; scrollbar-width: thin; }
.depth-week-timeline {
  flex: 1 0 auto;
  background-image: linear-gradient(to bottom, #b6ceef21 0 1px, transparent 1px);
  background-size: 100% calc(100% / var(--week-hours));
}
.depth-week-times { display: grid; grid-template-rows: repeat(var(--week-hours), minmax(0, 1fr)); }
.depth-week-times span { padding: 5px 3px; box-sizing: border-box; font-size: 9px; white-space: nowrap; text-align: center; color: #b8c7db; }
.depth-week-column { position: relative; min-width: 0; border-left: 1px solid #adc9e824; }
.depth-week-column[data-selected="true"] { background: #489aff10; }
.depth-week-all-day { flex: none; border-bottom: 1px solid #a5bfe22e; }
.depth-week-all-day > * { min-width: 0; padding: 4px; overflow-wrap: anywhere; font-size: 10px; }
.depth-cockpit [data-type] { --event-color: #1746be; --event-depth: #10275f; --event-edge: #6e9dff; }
.depth-cockpit [data-type="task"] { --event-color: #078841; --event-depth: #064f29; --event-edge: #45e38e; }
.depth-cockpit [data-type="reminder"] { --event-color: #b65b12; --event-depth: #763409; --event-edge: #ffae5f; }
.depth-cockpit [data-type="deadline"] { --event-color: #ba2927; --event-depth: #781718; --event-edge: #ff7f7a; }
.depth-cockpit [data-type="call"] { --event-color: #5429b8; --event-depth: #2f196d; --event-edge: #b699ff; }
.depth-cockpit [data-type="other"] { --event-color: #087b89; --event-depth: #064b58; --event-edge: #66dced; }
.depth-week-grid .depth-week-event { display: block; box-sizing: border-box; border: 1px solid color-mix(in srgb, var(--event-edge) 41%, transparent); background: var(--event-color); border-radius: 7px; text-align: left; font-size: 10px; overflow: hidden; padding: 4px; color: white; }
.depth-week-column .depth-week-event { position: absolute; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; }
.depth-week-event strong { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; max-width: 100%; overflow-wrap: anywhere; }
.depth-week-event span { white-space: nowrap; opacity: .88; }
.depth-week-event:hover { filter: brightness(1.2); z-index: 1; }
.depth-week-all-day button { width: 100%; margin-bottom: 3px; }
.depth-day-agenda { overflow: auto; padding: 12px; scrollbar-width: thin; }
.depth-day-heading h3 { margin: 0 0 8px; line-height: 1.2; font-size: 16px; }
.depth-day-heading button { min-height: 25px; font-size: 11px; }
.depth-day-muted { color: #bbcbe2; font-size: 12px; margin: 7px 0 9px; }
.depth-day-agenda .depth-day-event { width: 100%; display: grid; gap: 3px; text-align: left; border: 0; border-left: 3px solid var(--event-edge); background: color-mix(in srgb, var(--event-color) 52%, #0b1527); border-radius: 7px; padding: 8px; margin: 0 0 5px; }
.depth-day-event span { font-size: 11px; }
.depth-day-event strong { font-size: 12px; }
.depth-day-event[aria-expanded="true"] { outline: 1px solid var(--event-edge); outline-offset: -1px; }
.depth-day-details { display: grid; gap: 5px; border: 1px solid #b5cff332; border-radius: 8px; padding: 8px; font-size: 12px; overflow-wrap: anywhere; }
@media (max-width: 1000px) {
  .depth-cockpit { --stage-width: 76vw; --stage-height: min(60dvh, calc(100dvh - 178px)); }
  .depth-week-layout { grid-template-columns: minmax(0, 1fr) minmax(128px, 24%); gap: 8px; }
}
@media (max-width: 760px) {
  .depth-cockpit { --stage-width: calc(100vw - 56px); }
  .depth-week-top { display: grid; justify-content: start; margin-bottom: 8px; }
  .depth-week-layout { grid-template-columns: minmax(0,1fr); grid-template-rows: auto minmax(0,1fr); }
  .depth-week-scroll, .depth-week-gutter { display: none; }
  .depth-week-days { grid-template-columns: repeat(7,minmax(0,1fr)); border-bottom: 0; }
  .depth-week-days button { font-size: 10px; }
}
@media (max-height: 490px) and (min-width: 761px) { .depth-cockpit { --stage-height: calc(100dvh - 170px); } }
@media (prefers-reduced-motion: reduce) {
  .depth-cockpit[data-direction]:not([data-direction="0"]) :is(.depth-cockpit-slide, .depth-cockpit-ava)[data-active="true"] { animation: none; }
}

.depth-cockpit-slide[data-slide="calendar"] {
  width: min(80vw, 1330px);
  height: min(76dvh, calc(100dvh - 175px), 760px);
  box-sizing: border-box;
  background:
    radial-gradient(42% 90% at 0% 0%, #323540 0%, transparent 85%),
    radial-gradient(38% 90% at 100% 112%, #1d212b 0%, transparent 95%),
    linear-gradient(145deg, #191a20, #101115 37%, #0d0e12 80%, #16191f);
  border: 1px solid transparent;
  box-shadow: 0 30px 65px -17px #02030cdb, 0 0 26px #5899ff38;
}
.depth-cockpit-slide[data-slide="calendar"]::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  border: 1px solid transparent;
  background: linear-gradient(135deg,#b7d7ff 0%,#70a7ff 8%,#637789 26%,#323e54 53%,#5586d0 85%,#acd0ff 100%) border-box;
  mask: linear-gradient(#000 0 0) padding-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  pointer-events: none;
}
.depth-cockpit-slide[data-slide="calendar"]::after {
  content: '';
  position: absolute;
  inset: 1px;
  border-radius: inherit;
  box-shadow: inset 4px 5px 26px #689dff32, inset -4px -5px 22px #729cff25;
  pointer-events: none;
}
.depth-cockpit-slide[data-slide="calendar"] .depth-cockpit-content { padding: clamp(14px, 1.6vw, 24px); }
.depth-calendar-layout { flex: 1; min-height: 0; display: grid; grid-template-columns: clamp(182px, 16vw, 245px) minmax(0, 1fr); gap: 14px; }
.depth-calendar-rail, .depth-calendar-main { min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.depth-calendar-rail { gap: 10px; overflow: auto; scrollbar-width: thin; touch-action: pan-y; }
.depth-calendar-title { flex: none; padding: 1px 2px 2px; }
.depth-calendar-title i { display: grid; place-items: center; flex: none; width: 38px; height: 38px; border-radius: 11px; border: 1px solid #c8dfff2b; background: #ffffff09; }
.depth-calendar-box { border: 1px solid #c9cfe023; border-radius: 13px; padding: 11px; background: linear-gradient(154deg,#1d1e25,#13151b); box-shadow: inset 0 1px #eef2ff0b; flex: none; }
.depth-calendar-box-heading { display: flex; align-items: center; gap: 6px; justify-content: space-between; margin-bottom: 7px; }
.depth-calendar-box-heading h3 { display: flex; gap: 6px; align-items: center; margin: 0; font-size: 13px; letter-spacing: -.012em; font-weight: 580; }
.depth-calendar-box-heading > span { font-size: 11px; color: #adbfda; }
.depth-calendar-box-heading svg { flex: none; color: #a4c6fa; }
.depth-calendar-arrows, .depth-calendar-toolbar { display: flex; align-items: center; gap: 6px; }
.depth-calendar-arrows button, .depth-calendar-add, .depth-event-heading button { display: grid; place-items: center; padding: 0; width: 26px; height: 26px; border: 1px solid #c2d5f21c; border-radius: 7px; background: #d0e3ff0b; }
.depth-calendar-add { width: 33px; height: 33px; background: #214e95; border-color: #4486df70; }
.depth-calendar-arrows button:hover, .depth-event-heading button:hover { background: #b5d2ff25; }
.depth-mini-grid { display: grid; grid-template-columns: repeat(7, minmax(0,1fr)); gap: 2px; text-align: center; }
.depth-mini-grid > span { color: #a3aec2; font-size: 10px; padding-bottom: 3px; }
.depth-mini-grid button { position: relative; display: grid; place-items: center; height: 25px; padding: 0; border: 0; border-radius: 8px; background: transparent; font-size: 12px; }
.depth-mini-grid button[data-outside="true"] { color: #808c9f; }
.depth-mini-grid button[aria-current="date"] { color: #84b8ff; }
.depth-mini-grid button[aria-pressed="true"] { background: #225bb9; color: white; }
.depth-mini-grid button:hover:not([aria-pressed="true"]) { background: #a5c8fd22; }
.depth-mini-grid button[data-busy="true"]::after { content: ''; position: absolute; bottom: 2px; left: calc(50% - 1.5px); width: 3px; height: 3px; border-radius: 50%; background: #7dbdff; }
.depth-cockpit-slide button.depth-inline-link { flex: none; padding: 1px 0; background: transparent; border: 0; color: #a4c7ff; font-size: 11px; }
.depth-calendar-box .depth-day-event { display: flex; width: 100%; gap: 6px; margin: 0; min-height: 22px; align-items: center; text-align: left; padding: 2px 0 2px 11px; position: relative; border: 0; color: #ecf3ff; background: transparent; }
.depth-calendar-box .depth-day-event::before { content: ''; position: absolute; left: 1px; width: 6px; height: 6px; border-radius: 2px; background: var(--event-edge); }
.depth-calendar-box .depth-day-event strong { order: -1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 12px; font-weight: 550; }
.depth-calendar-box .depth-day-event span { flex: none; margin-left: auto; color: #bbc6d6; font-size: 11px; }
.depth-calendar-box .depth-day-event:hover, .depth-calendar-box .depth-day-event[aria-expanded="true"] { background: #7ba5da18; border-radius: 5px; }
.depth-time-metric { display: grid; align-items: center; grid-template-columns: 56px minmax(0,1fr) 29px; gap: 6px; min-height: 20px; font-size: 11px; }
.depth-time-metric i { height: 4px; background: #b4c5e51c; border-radius: 10px; overflow: hidden; }
.depth-time-metric b { display: block; height: 100%; background: var(--event-edge); border-radius: inherit; }
.depth-time-metric small { color: #aabbd2; text-align: right; }
.depth-calendar-source { position: relative; display: grid; grid-template-columns: auto minmax(0,1fr) auto; gap: 7px; align-items: center; font-size: 12px; }
.depth-calendar-source select { grid-column: 2 / -1; font: inherit; color: #a4c7ff; width: 100%; min-width: 0; appearance: none; padding: 2px 20px 2px 0; background: transparent; border: 0; }
.depth-calendar-source select option { background: #151e2b; color: #fff; }
.depth-calendar-source > svg:last-child { position: absolute; right: 10px; bottom: 11px; pointer-events: none; }
.depth-calendar-preview-state { display: flex; align-items: center; justify-content: space-between; gap: 5px; padding: 0 3px; font-size: 11px; color: #aeb8cc; }
.depth-cockpit-slide button.depth-calendar-sample-button { padding: 8px; border-radius: 8px; border: 1px solid #9fc8ff48; background: #17253b; color: #c8ddff; font-size: 12px; }
.depth-calendar-main { border: 1px solid #c7cfdf16; border-radius: 16px; padding: 12px; background: #101116; }
.depth-calendar-main .depth-calendar-mobile-title { display: none; }
.depth-calendar-main .depth-week-top { gap: 6px; margin-bottom: 10px; }
.depth-week-nav > span { font-size: clamp(13px, 1.08vw, 17px); font-weight: 560; letter-spacing: -.016em; }
.depth-calendar-views { display: inline-flex; padding: 3px; border: 1px solid #d3e4ff1c; background: #161e2c; border-radius: 10px; }
.depth-calendar-views button { text-transform: capitalize; font-size: 12px; min-height: 25px; border: 0; border-radius: 7px; padding: 0 10px; background: transparent; }
.depth-calendar-views button[aria-pressed="true"] { background: #265eb1; color: #fff; box-shadow: inset 0 1px #ffffff26; }
.depth-calendar-body { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 7px; }
.depth-calendar-body .depth-week-grid { flex: 1; min-height: 0; border-radius: 10px; border-color: #c2cbdd1c; background: #0c0e13; }
.depth-calendar-body .depth-week-days, .depth-calendar-body .depth-week-all-day, .depth-calendar-body .depth-week-timeline {
  grid-template-columns: 49px repeat(var(--calendar-days, 7), minmax(0, 1fr));
}
.depth-calendar-body .depth-week-days button { display: flex; align-items: center; justify-content: center; gap: 5px; min-height: 34px; font-size: 12px; }
.depth-calendar-body .depth-week-days button strong { font-size: 13px; font-weight: 620; }
.depth-calendar-body .depth-week-days button[aria-pressed="true"] { background: #edf3ff; color: #111824; }
.depth-week-gutter { display: grid; place-items: center; font-size: 10px; color: #aab6cc; }
.depth-calendar-main .depth-week-times span { font-size: 10px; }
.depth-calendar-main .depth-week-column { border-left-color: #c1cde11b; }
.depth-calendar-main .depth-week-timeline { background-image: linear-gradient(to bottom,#bacbe019 0 1px, transparent 1px); }
.depth-calendar-main .depth-week-event { padding: 4px 6px; border-color: color-mix(in srgb,var(--event-edge) 38%,transparent); border-radius: 8px; background: linear-gradient(150deg,var(--event-color),var(--event-depth)); box-shadow: inset 0 1px #f2f6ff18; font-size: 11px; }
.depth-calendar-main .depth-week-event strong { flex-shrink: 0; font-size: clamp(11px,.8vw,13px); font-weight: 620; line-height: 1.12; }
.depth-calendar-main .depth-week-event > span:not(.depth-attendees) { font-size: clamp(10px,.7vw,12px); }
.depth-attendees { display: inline-flex; align-items: center; margin-top: 2px; flex: none; }
.depth-attendees > span { width: 20px; height: 20px; border-radius: 50%; flex: none; display: inline-grid; place-items: center; color: #f6f9ff; background: #285487; border: 1px solid #e5eeffbf; box-sizing: border-box; line-height: 1; font-size: 9px; font-weight: 650; overflow: hidden; }
.depth-attendees > span + span { margin-left: -3px; }
.depth-attendees > span[data-tone="1"] { background: #68447e; }
.depth-attendees > span[data-tone="2"] { background: #266555; }
.depth-attendees img { display: block; width: 100%; height: 100%; object-fit: cover; }
.depth-attendees small { color: #c1d3ee; margin-left: 3px; font-size: 8px; }
.depth-calendar-month { display: grid; grid-template-columns: repeat(7,minmax(0,1fr)); grid-template-rows: 24px repeat(6,minmax(30px,1fr)); flex: 1; min-height: 0; overflow: auto; gap: 1px; background: #273149; border: 1px solid #273149; border-radius: 10px; }
.depth-calendar-month > span { align-content: center; text-align: center; background: #131c2a; font-size: 11px; }
.depth-calendar-month button { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; min-height: 0; min-width: 0; padding: 4px; border: 0; background: #0d1421; overflow: hidden; font-size: 11px; }
.depth-calendar-month button[data-outside="true"] { color: #8996a9; background: #0b111b; }
.depth-calendar-month button[aria-pressed="true"] { box-shadow: inset 0 0 0 1px #5d9bfa; background: #172a48; }
.depth-calendar-month button small { display: block; max-width: 100%; border-radius: 3px; padding: 1px 3px; background: var(--event-color); color: white; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.depth-calendar-month em { font-size: 9px; color: #a2c2ef; }
.depth-event-popover { position: absolute; z-index: 2; top: 15%; right: 9%; width: min(350px, 87%); max-height: 83%; overflow: auto; box-sizing: border-box; border: 1px solid #a4b0c14a; border-radius: 16px; background: linear-gradient(155deg,#22232a,#14161c 78%); box-shadow: 0 20px 52px #000b, inset 0 1px 0 #e6edff12; padding: 16px; }
.depth-event-heading { display: flex; gap: 7px; align-items: center; margin-bottom: 13px; }
.depth-event-heading h3 { display: flex; align-items: center; gap: 7px; margin: 0 auto 0 0; font-size: 18px; font-weight: 570; letter-spacing: -.022em; min-width: 0; overflow-wrap: anywhere; }
.depth-event-heading h3 svg { flex: none; color: #a5caff; }
.depth-event-heading button { flex: none; }
.depth-event-row { display: flex; align-items: center; gap: 9px; margin: 8px 0; min-width: 0; padding: 6px 0; font-size: 13px; }
.depth-event-row svg { flex: none; color: #a4bce8; }
.depth-event-time > span { border: 1px solid #bcc7dc23; background: #0f1117; border-radius: 8px; padding: 6px 8px; }
.depth-event-time small { color: #bec5d4; }
a.depth-event-row { color: #b0d0ff; text-decoration: none; }
.depth-event-tags { display: flex; gap: 6px; flex-wrap: wrap; margin: 9px 0; }
.depth-event-tags span { padding: 3px 7px; border-radius: 10px; background: var(--event-color, #2b3c56); font-size: 10px; }
.depth-event-people > span:last-child, .depth-event-description { color: #c5d3e6; overflow-wrap: anywhere; }
.depth-event-people .depth-attendees > span { width: 28px; height: 28px; }
.depth-event-description { font-size: 12px; white-space: pre-wrap; }
.depth-event-note, .depth-event-primary { width: 100%; min-height: 36px; padding: 7px; border: 1px solid #a7c3e83b; border-radius: 8px; background: #0e121a; }
.depth-agenda-popover .depth-day-event { display: flex; width: 100%; align-items: center; gap: 10px; text-align: left; margin-bottom: 6px; padding: 8px; border-radius: 8px; border: 1px solid #c9d9f323; border-left: 3px solid var(--event-edge); background: #11141c; }
.depth-agenda-popover .depth-day-event strong { order: -1; font-size: 13px; font-weight: 580; }
.depth-agenda-popover .depth-day-event span { margin-left: auto; color: #bbcae1; white-space: nowrap; }
.depth-agenda-popover .depth-day-event:hover { background: #253043; }
.depth-event-primary { background: #265eb1; }
.depth-event-editor { display: grid; gap: 7px; }
.depth-event-editor label { display: grid; gap: 3px; min-width: 0; font-size: 11px; color: #c5d3e6; }
.depth-event-editor :is(input,textarea,select) { width: 100%; box-sizing: border-box; min-width: 0; background: #0a111d; border: 1px solid #9cb6df3b; border-radius: 6px; padding: 5px; color: #f6f9ff; font: inherit; color-scheme: dark; }
.depth-event-form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.depth-event-editor .depth-event-check { display: flex; align-items: center; }
.depth-event-check input { width: auto; }
@media (max-width: 960px) {
  .depth-cockpit-slide[data-slide="calendar"] { width: min(91vw, 820px); }
  .depth-calendar-layout { grid-template-columns: minmax(159px, 24%) minmax(0,1fr); gap: 8px; }
  .depth-calendar-views button { padding: 0 7px; }
}
@media (max-width: 760px) {
  .depth-cockpit-slide[data-slide="calendar"] { height: min(76dvh, calc(100dvh - 155px)); border-radius: 21px; }
  .depth-cockpit-slide[data-slide="calendar"] .depth-cockpit-content { padding: 10px; }
  .depth-calendar-layout { display: flex; flex-direction: column; overflow: auto; touch-action: pan-y; }
  .depth-calendar-main { order: -1; min-height: 255px; padding: 8px; }
  .depth-calendar-main .depth-calendar-mobile-title { display: flex; margin-bottom: 9px; }
  .depth-calendar-main .depth-week-top { display: flex; flex-wrap: wrap; justify-content: space-between; }
  .depth-calendar-body .depth-week-days { grid-template-columns: repeat(var(--calendar-days, 7), minmax(0,1fr)); }
  .depth-calendar-body { flex: none; }
  .depth-calendar-body .depth-week-days button { flex-direction: column; font-size: 10px; }
  .depth-calendar-rail { overflow: visible; display: grid; flex: none; }
  .depth-calendar-title { display: none !important; }
  .depth-calendar-month { min-height: 250px; }
  .depth-event-popover { top: 1px; right: 2%; max-height: calc(100dvh - 225px); }
}
`;
