import { aspireDockSelection } from '@/components/ui/3d-frosted-glass-dock.web';

export const depthConversationPalette = {
  border: '#97b9ec52',
  background: 'linear-gradient(153deg,#374858af,#181d26e0)',
  shadow: 'inset 0 1px #d6e7ff16, 0 6px 16px #05081132',
  icon: '#a6cbff',
};

export const depthFinanceStyles = `
.depth-cockpit-slide[data-slide="finance"] {
  width: min(79vw, 1240px); height: min(77dvh, calc(100dvh - 156px), 730px);
  border: 1px solid #a9b5c074;
  background: radial-gradient(ellipse at 21% 39%, #2b426b85, transparent 40%),
    radial-gradient(ellipse at 51% 115%, #1c55a63b, transparent 50%),
    linear-gradient(117deg, #2b2c33ec, #17181eea 52%, #15171cf4);
  backdrop-filter: blur(28px) saturate(.82); -webkit-backdrop-filter: blur(28px) saturate(.82);
  box-shadow: 0 28px 75px #0909099c, 0 0 22px #4d8cff30, inset 0 1px 1px #d5e4ff55, inset 0 -1px #398aff76;
}
.depth-finance {
  --cash-blue: #7dbbff; --cash-green: #58e9b7; --cash-amber: #ffc470; --cash-red: #ff8b8d;
  --cash-muted: #abb5c8; --cash-border: #c9d9f22d;
  display: flex; flex-direction: column; gap: clamp(10px, 1.6dvh, 17px); box-sizing: border-box;
  height: 100%; padding: clamp(14px, 1.9vw, 26px); min-height: 0; touch-action: pan-y;
  color: #f4f7ff; font-variant-numeric: tabular-nums;
}
.depth-finance h2, .depth-finance h3, .depth-finance p { margin: 0; }
.depth-finance-scroll { flex: 1; min-height: 0; overflow: auto; scrollbar-width: thin; }
.depth-finance-body { display: grid; grid-template-columns: minmax(0,.99fr) minmax(0,1.2fr); gap: clamp(12px, 1.6vw, 22px); min-height: 100%; }
.depth-finance-finn {
  position: relative; isolation: isolate; display: flex; flex-direction: column; min-width: 0;
  padding: clamp(10px, 1.1vw, 16px) clamp(12px, 2vw, 29px) 14px clamp(7px, 1.25vw, 18px);
  border-right: 1px solid #a7c3ef29;
}
.depth-finance-identity { display: flex; gap: 12px; align-items: center; }
.depth-finance-identity h2 { font-size: clamp(23px, 2.25vw, 32px); font-weight: 640; line-height: 1.02; letter-spacing: -.035em; }
.depth-finance-identity div > span { display: block; margin-top: 5px; font-size: 12px; color: #b6cdf6; }
.depth-finance-monogram {
  display: grid; flex: none; place-items: center; width: 42px; height: 42px; border-radius: 50%;
  background: linear-gradient(140deg,#2459a5,#11284e); box-shadow: inset 0 0 0 1px #81afff67; font-size: 18px;
}
.depth-finance-orb { min-height: 170px; width: 100%; height: 0; flex: 1; position: relative; pointer-events: none; }
.depth-finance-orb video, .depth-finance-orb img {
  position: absolute; top: 50%; left: 50%; width: 149%; height: 133%; display: block; object-fit: contain;
  transform: translate(-50%, -50%); background: transparent;
}
.depth-finance-orb[data-live="true"] > :is(video, img) { visibility: hidden; }
.depth-finance-live-video {
  position: absolute; top: 50%; left: 50%; width: 124%; height: 112%;
  transform: translate(-50%, -50%); border: 0; background: transparent; opacity: 0;
}
.depth-finance-live-video[data-connected="true"] { opacity: 1; }
.depth-finance-briefing { display: grid; gap: 8px; padding-top: 13px; }
.depth-finance-briefing h3 { font-size: clamp(17px, 1.75vw, 23px); font-weight: 590; letter-spacing: -.025em; }
.depth-finance-briefing p { max-width: 46ch; color: var(--cash-muted); line-height: 1.5; font-size: clamp(12px, 1vw, 14px); }
.depth-finance-conversation { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 7px; margin-top: 6px; }
.depth-cockpit-slide .depth-finance-conversation button {
  display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 6px; min-height: 59px; padding: 6px 4px;
  border: 1px solid ${depthConversationPalette.border}; border-radius: 12px; background: ${depthConversationPalette.background};
  box-shadow: ${depthConversationPalette.shadow}; font-size: clamp(10px, 1.05vw, 13px); line-height: 1.2;
}
.depth-finance-conversation svg { color: ${depthConversationPalette.icon}; flex: none; }
.depth-cockpit-slide .depth-finance-conversation button:hover,
.depth-cockpit-slide .depth-finance-conversation button[aria-pressed="true"] { background: linear-gradient(153deg,#235cab,#132f59); border-color: #9dc9ffad; }
.depth-cockpit-slide .depth-finance-conversation button:disabled { opacity: .62; cursor: wait; }
.depth-finance-briefing .depth-finance-voice-status { font-size: 11px; color: #c4ddff; }
.depth-finance-metrics { display: flex; flex-direction: column; min-width: 0; gap: clamp(8px, 1.3dvh, 13px); }
.depth-finance-balances { display: grid; grid-template-columns: minmax(0,1.25fr) minmax(0,1fr); gap: 1px; border: 1px solid var(--cash-border); border-radius: 15px; overflow: hidden; background: var(--cash-border); }
.depth-finance-balances > div { display: flex; flex-direction: column; gap: 5px; padding: clamp(10px, 1.4vw, 19px); background: #181b22; min-width: 0; }
.depth-finance-balances .depth-finance-balance { background: radial-gradient(ellipse at 0% 0%,#23466e94, transparent 85%),#171e29; }
.depth-finance-balances > div > div { display: flex; align-items: center; gap: 7px; font-size: 12px; }
.depth-finance-balance svg { color: var(--cash-blue); flex: none; }
.depth-finance-payment svg { color: var(--cash-amber); flex: none; }
.depth-finance-balances strong { line-height: 1.08; font-size: clamp(21px, 3vw, 43px); font-weight: 630; letter-spacing: -.048em; overflow-wrap: anywhere; }
.depth-finance-payment strong { font-size: clamp(19px, 2.4vw, 32px); margin-top: auto; }
.depth-finance-balances > div > span { font-size: 11px; color: var(--cash-muted); line-height: 1.3; overflow-wrap: anywhere; }
.depth-finance-chart { display: flex; flex-direction: column; flex: 1; min-width: 0; padding: clamp(11px, 1.3vw, 17px); border: 1px solid var(--cash-border); border-radius: 15px; background: #13161ce0; }
.depth-finance-chart header, .depth-finance-chart header > div { display: flex; align-items: center; gap: 8px; }
.depth-finance-chart header { justify-content: space-between; margin-bottom: 8px; }
.depth-finance-chart header svg { color: var(--cash-blue); flex: none; }
.depth-finance-chart h3 { font-size: 15px; font-weight: 620; }
.depth-finance-chart header > span, .depth-finance-chart-empty { color: var(--cash-muted); font-size: 11px; }
.depth-finance-chart-empty { display: grid; flex: 1; place-items: center; min-height: 90px; text-align: center; }
.depth-finance-chart:has(.depth-finance-waterfall) {
  border-color: #93b6e53e;
  background: radial-gradient(ellipse at 100% 105%, #10336750, transparent 56%),
    radial-gradient(ellipse at 2% -10%, #536f9142, transparent 48%),
    linear-gradient(150deg, #191e27, #10131a 58%, #121822);
  box-shadow: inset 0 1px 0 #d7e7ff19, 0 8px 24px #080d1469;
}
.depth-finance-chart:has(.depth-finance-waterfall) header svg { color: #98ccff; filter: drop-shadow(0 0 5px #3f93ff93); }
.depth-finance-waterfall, .depth-finance-waterfall-labels { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); }
.depth-finance-waterfall {
  position: relative; isolation: isolate; flex: 1; min-height: 83px;
  background: repeating-linear-gradient(to top, transparent 0 calc(25% - 1px), #c8dcff12 calc(25% - 1px) 25%);
}
.depth-finance-waterfall-zero { position: absolute; inset-inline: 0; border-top: 1px solid #abc9ef68; }
.depth-finance-bar-column { position: relative; }
.depth-finance-bar {
  position: absolute; inset-inline: 17%; border-radius: 8px;
  background: linear-gradient(106deg, #ffffff24 0%, transparent 31%, transparent 68%, #04122645 100%),
    linear-gradient(177deg, var(--bar-hi) 0%, var(--bar-mid) 28%, var(--bar-low) 96%);
  box-shadow: inset 0 0 0 1px var(--bar-edge), inset 0 2px 1px var(--bar-rim),
    inset 0 -6px 14px #030c283b, 0 4px 17px var(--bar-glow);
  transition: filter .23s ease, box-shadow .23s ease;
}
.depth-finance-waterfall [data-color="blue"] { --bar-hi: #6395ff; --bar-mid: #3e70ef; --bar-low: #1539a8; --bar-edge: #84a9ff91; --bar-rim: #c2d7ff96; --bar-glow: #3064ff55; }
.depth-finance-waterfall [data-color="green"] { --bar-hi: #68ffd0; --bar-mid: #16dba1; --bar-low: #067c68; --bar-edge: #81fbd3a5; --bar-rim: #cbffedbf; --bar-glow: #15edac56; }
.depth-finance-waterfall [data-color="amber"] { --bar-hi: #ffda8c; --bar-mid: #ff9f3e; --bar-low: #ad4b16; --bar-edge: #ffd18e9f; --bar-rim: #fff0bfb5; --bar-glow: #ff8b3658; }
.depth-finance-waterfall [data-color="projection"] { --bar-hi: #80e3ff; --bar-mid: #25a9ff; --bar-low: #174ed5; --bar-edge: #93e3ffb5; --bar-rim: #dbf7ffd9; --bar-glow: #27adff80; }
.depth-finance-waterfall [data-color="risk"] { --bar-hi: #ff99a9; --bar-mid: #f65e7a; --bar-low: #981a46; --bar-edge: #ffaabb9c; --bar-rim: #ffd8dfbf; --bar-glow: #fb587066; }
.depth-finance-bar-column:hover .depth-finance-bar { filter: brightness(1.14) saturate(1.1); }
.depth-finance-bar-connector { position: absolute; left: 83%; width: 34%; border-top: 1px dashed #b9d4f684; }
.depth-finance-waterfall-labels { text-align: center; margin-top: 6px; }
.depth-finance-waterfall-labels > div { display: grid; gap: 2px; min-width: 0; }
.depth-finance-waterfall-labels strong {
  font-size: clamp(10px, 1.17vw, 15px); font-weight: 630; overflow-wrap: anywhere;
  transition: color .23s ease, text-shadow .23s ease;
}
.depth-finance-waterfall-labels span { font-size: 10px; color: var(--cash-muted); }
.depth-finance-waterfall-labels [data-color="blue"] strong { color: var(--cash-blue); }
.depth-finance-waterfall-labels [data-color="projection"] strong { color: #a4e7ff; font-weight: 760; text-shadow: 0 0 12px #299cf185; }
.depth-finance-waterfall-labels [data-color="risk"] strong { color: var(--cash-red); font-weight: 760; }
.depth-finance-waterfall-labels > div:last-child span { color: #d0dff3; }
.depth-finance-waterfall:has(.depth-finance-bar-column:nth-of-type(2):hover) + .depth-finance-waterfall-labels > div:nth-child(1) strong,
.depth-finance-waterfall:has(.depth-finance-bar-column:nth-of-type(3):hover) + .depth-finance-waterfall-labels > div:nth-child(2) strong,
.depth-finance-waterfall:has(.depth-finance-bar-column:nth-of-type(4):hover) + .depth-finance-waterfall-labels > div:nth-child(3) strong,
.depth-finance-waterfall:has(.depth-finance-bar-column:nth-of-type(5):hover) + .depth-finance-waterfall-labels > div:nth-child(4) strong {
  color: #f3faff; text-shadow: 0 0 12px #93caff8c;
}
@media (prefers-reduced-motion: no-preference) {
  .depth-cockpit-slide[data-active="true"] .depth-finance-bar {
    transform-origin: center bottom;
    animation: depth-finance-bar-enter .48s cubic-bezier(.19,1,.22,1) var(--bar-delay, 0ms) backwards;
  }
  .depth-finance-bar-column:nth-of-type(3) { --bar-delay: 45ms; }
  .depth-finance-bar-column:nth-of-type(4) { --bar-delay: 90ms; }
  .depth-finance-bar-column:nth-of-type(5) { --bar-delay: 135ms; }
  @keyframes depth-finance-bar-enter {
    from { opacity: 0; transform: scaleY(.72); }
    to { opacity: 1; transform: scaleY(1); }
  }
}
.depth-finance [data-color="green"] strong, .depth-finance b[data-color="green"] { color: var(--cash-green); }
.depth-finance [data-color="amber"] strong, .depth-finance b[data-color="amber"] { color: var(--cash-amber); }
.depth-finance-line { position: relative; flex: 1; min-height: 70px; margin-right: 42px; }
.depth-finance-line svg { width: 100%; height: 100%; position: absolute; inset: 0; overflow: visible; }
.depth-finance-line-point { position: absolute; width: 7px; height: 7px; background: #70b9ff; border: 1px solid #171b21; border-radius: 50%; transform: translate(-50%, -50%); }
.depth-finance-line-point[data-low="true"] { background: var(--cash-amber); }
.depth-finance-line-point[data-selected="true"] { outline: 2px solid #c3dbff; outline-offset: 2px; }
.depth-finance-line-scale { position: absolute; top: 12.5%; bottom: 6.25%; right: -42px; width: 38px; display: flex; flex-direction: column; justify-content: space-between; text-align: right; color: var(--cash-muted); font-size: 10px; }
.depth-finance-line-scale span:first-child { transform: translateY(-50%); }
.depth-finance-line-scale span:last-child { transform: translateY(50%); }
.depth-finance-day-buttons { display: flex; justify-content: space-between; gap: 2px; margin: 5px 38px 5px -5px; }
.depth-cockpit-slide .depth-finance-day-buttons button { min-width: 0; padding: 5px 4px; border: 1px solid transparent; border-radius: 6px; background: transparent; color: var(--cash-muted); font-size: clamp(8px, 1vw, 11px); white-space: nowrap; }
.depth-cockpit-slide .depth-finance-day-buttons button[aria-pressed="true"] { border-color: #6498d882; background: #23528c6b; color: #e4f1ff; }
.depth-finance-day-detail { display: grid; grid-template-columns: 1fr auto; align-items: start; gap: 4px 8px; font-size: 11px; }
.depth-finance-day-detail > div { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
.depth-finance-low { color: var(--cash-amber); font-size: 10px; }
.depth-finance-day-detail > span, .depth-finance-day-detail ul { color: var(--cash-muted); grid-column: 1 / -1; }
.depth-finance-day-detail ul { display: grid; gap: 3px; margin: 0; padding: 0; list-style: none; max-height: 55px; overflow: auto; scrollbar-width: thin; }
.depth-finance-day-detail li { display: flex; gap: 8px; justify-content: space-between; }
.depth-finance-day-detail li b { flex: none; }
.depth-finance-invoice-metrics {
  display: grid; gap: 9px; padding: clamp(10px, 1vw, 14px);
  border: 1px solid var(--cash-border); border-radius: 15px;
  background: radial-gradient(ellipse at 100% 95%,#52263552,transparent 60%), linear-gradient(145deg,#202734,#141921 75%);
  box-shadow: inset 0 1px #e4eeff15;
}
.depth-finance-invoice-metrics header { display: flex; gap: 8px; align-items: center; justify-content: space-between; }
.depth-finance-invoice-metrics h3 { display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 620; }
.depth-finance-invoice-metrics h3 svg { color: var(--cash-blue); flex: none; }
.depth-cockpit-slide .depth-finance-invoice-metrics button {
  display: flex; align-items: center; gap: 4px; min-height: 28px; padding: 0 7px;
  border: 1px solid #a9c8f237; border-radius: 8px; color: #bad9ff; background: #87aff011; font-size: 11px; white-space: nowrap;
}
.depth-cockpit-slide .depth-finance-invoice-metrics button:hover { background: #87aff02f; border-color: #a9c8f266; }
.depth-finance-invoice-figures { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); }
.depth-finance-invoice-figures > div { display: grid; align-content: start; gap: 3px; min-width: 0; padding-right: 5px; }
.depth-finance-invoice-figures > div + div { border-left: 1px solid var(--cash-border); padding-left: clamp(5px,1vw,14px); }
.depth-finance-invoice-figures span, .depth-finance-invoice-figures small { color: var(--cash-muted); font-size: 10px; }
.depth-finance-invoice-figures strong { font-size: clamp(15px, 1.68vw, 25px); line-height: 1.08; letter-spacing: -.035em; overflow-wrap: anywhere; }
.depth-finance-invoice-figures [data-risk="true"] { color: var(--cash-red); }
.depth-finance-aging { display: grid; gap: 6px; padding-top: 7px; border-top: 1px solid var(--cash-border); }
.depth-finance-aging h4 { margin: 0; color: #d3deed; font-size: 10px; font-weight: 600; }
.depth-finance-aging-track { display: flex; height: 7px; overflow: hidden; border-radius: 99px; background: #303a4b; }
.depth-finance-aging-track span { flex-basis: 0; background: linear-gradient(#ffcc85,#dc873c); }
.depth-finance-aging-track span:nth-child(2) { background: linear-gradient(#ff977e,#db624b); }
.depth-finance-aging-track span:nth-child(3) { background: linear-gradient(#f981a2,#ae3165); }
.depth-finance-aging-track span.depth-finance-open-share { background: linear-gradient(#7299cb,#364b63); }
.depth-finance-aging-legend { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 4px; }
.depth-finance-aging-legend > span { display: flex; align-items: center; flex-wrap: wrap; column-gap: 4px; color: var(--cash-muted); font-size: 10px; }
.depth-finance-aging-legend i { width: 6px; height: 6px; border-radius: 50%; background: #ffc782; flex: none; }
.depth-finance-aging-legend > span:nth-child(2) i { background: #ff9179; }
.depth-finance-aging-legend > span:nth-child(3) i { background: #f97da0; }
.depth-finance-aging-legend b { color: #edf4ff; font-weight: 620; }
.depth-finance footer { display: flex; flex: none; justify-content: center; }
.depth-cockpit-slide button.depth-finance-enter {
  display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-height: 46px; width: min(100%, 304px);
  padding: 0 18px; border: 1px solid ${aspireDockSelection.border}; border-radius: 24px; color: #fff;
  background: ${aspireDockSelection.background}; font-size: clamp(14px, 1.5vw, 18px); font-weight: 600;
  box-shadow: 0 6px 21px #0b20466b, inset 0 1px 1px #fff4, inset 0 -1px #000a;
}
.depth-finance-enter svg { color: ${aspireDockSelection.icon}; }
.depth-cockpit-slide button.depth-finance-enter:hover { filter: brightness(1.16); }
@media (max-width: 760px) {
  .depth-cockpit-slide[data-slide="finance"] { width: calc(100vw - 38px); height: min(77dvh, calc(100dvh - 152px)); border-radius: 20px; }
  .depth-finance-body { grid-template-columns: minmax(0,1fr); }
  .depth-finance-finn { padding: 7px 0 15px; border-right: none; border-bottom: 1px solid #a7c3ef29; }
  .depth-finance-orb { flex: none; height: 187px; }
  .depth-finance-metrics { gap: 9px; }
  .depth-finance-waterfall { min-height: 104px; }
  .depth-finance-line { min-height: 95px; }
}
`;
