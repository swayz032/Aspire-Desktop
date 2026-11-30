/** Surface and reading hierarchy for the desktop email workspace. */
export const emailClarityStyles = `
.ec-app{--ec-bg:#090b0d;--ec-panel:#111315;--ec-line:#4a565e;--ec-text:#fff;--ec-muted:#edf4fa;--ec-amber:#ffda86;--ec-blue:#86ceff;--ec-mint:#8ee2c0;font-size:16px;font-weight:500}
.ec-workspace{background:#090b0d;min-height:0}
.ec-sidebar{background:linear-gradient(180deg,#101214,#0b0d0f);border-right-color:#ffffff1b}
.ec-sidebar>.ec-brand{margin-bottom:22px}
@media(max-width:760px){.ec-sidebar>.ec-brand{margin-bottom:0}}





.ec-sidebar nav>a,.ec-sidebar nav>button,.ec-sidebar-bottom>a,.ec-sidebar-bottom>button{font-size:15px;color:#f2f7fb;padding-top:13px;padding-bottom:13px}
.ec-sidebar nav svg,.ec-sidebar-bottom svg{color:#d0dbe3;stroke-width:2}
.ec-sidebar nav .is-selected{background:linear-gradient(100deg,#d79f4524,#d79f4509);color:#ffdf9a;box-shadow:inset 3px 0 #ffcc68,inset 0 0 0 1px #d7a35b42}
.ec-sidebar nav .is-selected svg{color:#ffda86}
.ec-return-home{font-size:14px;color:#edf6fd!important;border-bottom-color:#ffffff1b}
.ec-nav-label{font-size:13px;color:#d8edfc}
.ec-profile{border-top-color:#ffffff1b;font-size:14px}
.ec-profile small{font-size:13px;color:#e2f1fb}
.ec-profile>span{background:#183d57;border-color:#68b6ed;color:#d4eeff}
.ec-workspace-controls{padding-top:25px;padding-bottom:25px;background:#090b0d}
.ec-account-control select,.ec-folder-menu summary{font-size:14px;color:#f1f8fd}
.ec-account-control select{width:150px}
.ec-account-control>svg,.ec-folder-menu summary>svg{color:#86ceff}
.ec-account-dot{background:#75caff;width:7px;height:7px}
.ec-mode-dock{background:linear-gradient(135deg,#1a1d20,#111315);border-color:#45494d;box-shadow:inset 0 1px 0 #ffffff16,0 12px 28px #0004}
.ec-app .ec-mode-dock>button{color:#f4f9fc;font-size:15px;font-weight:550}
.ec-mode-dock>button>svg{color:#8dd3ff}
.ec-mode-dock>button[aria-pressed=true]>svg{color:#ffe0a1}
.ec-mode-indicator{background:linear-gradient(#362c1e,#211b14);box-shadow:inset 0 0 0 1px #d7b67680}
.ec-app .ec-mode-dock>button[aria-pressed=true]{color:#ffe3ac}


.ec-app .ec-canvas-heading>div>p{color:#e0eef8;font-size:16px;font-weight:500;line-height:1.6}
.ec-app .ec-canvas-heading h1{color:#fff;font-weight:550}
.ec-app .ec-canvas-heading h1>span{color:#d7ecfb;font-weight:500}
.ec-app .ec-segmented{background:#16191b;border-color:#45494d}
.ec-app .ec-segmented>button{color:#edf6fd;font-size:14px;font-weight:550;padding:8px 12px}
.ec-app .ec-segmented>button[aria-pressed=true]{background:#30271c;color:#fff;box-shadow:inset 0 0 0 1px #a98b5f}
.ec-text-button{color:#ffdd93!important;font-size:15px;font-weight:550}
.ec-app .ec-button{font-size:15px!important;min-height:44px}
.ec-secondary{background:#1c2023!important;border-color:#45494d!important;color:#fff!important}
.ec-secondary svg{color:#8ed3ff}
.ec-primary{background:linear-gradient(135deg,#ffe4a6,#f4c16a)!important;border-color:#ffe8b8!important;color:#261b08!important}


.ec-list-canvas,.ec-calendar,.ec-focused{padding:30px 30px 10px;border:1px solid #45494d;border-radius:16px;background:linear-gradient(155deg,#141719,#0a0c0e 75%);box-shadow:inset 0 1px 0 #ffffff0a,0 20px 50px #0003}
.ec-list-tools{margin-bottom:30px}
.ec-list-day>h2{font-size:18px;color:#fff;font-weight:600;margin-bottom:19px}
.ec-list-columns{font-size:15px;color:#e4f2fc;border-bottom-color:#45494d;padding-bottom:17px;font-weight:550}
.ec-list-open{border-bottom-color:#45494d!important;padding:26px 16px!important}
.ec-list-open:hover{background:#ffffff08!important}
.ec-list-sender strong{font-size:18px;line-height:1.5;color:#fff;font-weight:650}
.ec-list-sender>span>span{font-size:16px;color:#e3f1fb}
.ec-list-sender strong>i{background:#ffd477;width:7px;height:7px;box-shadow:0 0 8px #ffce6840}
.ec-list-subject>strong{font-size:20px;font-weight:600;color:#fff;line-height:1.55}
.ec-list-subject>span{font-size:16px;line-height:1.7;color:#edf4fa}
.ec-list-subject>small{font-size:14px;color:#a9ddff;font-weight:550;gap:12px}
.ec-list-subject>small>span{color:#e3f3ff}
.ec-list-subject>small svg{color:#8ed3ff}
.ec-list-action>span{
  display:block;
  box-sizing:border-box;
  width:176px;
  max-width:100%;
  height:42px;
  padding:0 6px;
  line-height:40px;
  text-align:center;
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
  background:#342819;
  border-color:#b58d46;
  color:#ffe1a0;
  font-size:15px;
  font-weight:550;
}


.ec-sender-mark{width:48px;height:48px;font-size:15px;border-color:color-mix(in srgb,var(--sender-color) 65%,transparent);background:color-mix(in srgb,var(--sender-color) 20%,#182026);color:var(--sender-color);font-weight:650}
.ec-list-columns,.ec-list-open{grid-template-columns:minmax(220px,1.05fr) minmax(230px,2fr) minmax(170px,.8fr)}

.ec-app .ec-weekdays{font-size:16px;color:#f3f8fc;font-weight:550}
.ec-month-grid{border-color:#45494d;background:#111315}
.ec-app .ec-day{border-color:#45494d!important;background:#141719}
.ec-app .ec-day:hover{background:#26292c}
.ec-app .ec-day.is-outside{background:#101214}
.ec-app .ec-day.is-outside time{color:#c7d8e5}
.ec-app .ec-day.is-today{background:linear-gradient(140deg,#382d1e,#221d16);box-shadow:inset 0 0 0 2px #e5be70}
.ec-app .ec-day-top time{font-size:18px;color:#fff;font-weight:600}
.ec-app .ec-day.is-today time{color:#2a1d08;background:#ffdc8d}
.ec-app .ec-day-top small{font-size:15px;color:#d9efff;font-weight:550}
.ec-app .ec-day-mail b{font-size:16px;font-weight:650;color:#fff;line-height:1.6}
.ec-app .ec-day-mail .ec-calendar-subject{font-size:14px;color:#edf7ff;line-height:1.6}
.ec-day-mail>span{border-left-color:var(--sender-color,#83cfff);border-left-width:3px}
.ec-app .ec-day-mail em{font-size:14px;color:#ffdb91;font-weight:550}
.ec-calendar-note{font-size:14px;color:#deedf7}
.ec-date-controls>button{color:#e6f5ff}
.ec-date-controls>button:first-child{font-size:14px;border-color:#45494d;background:#1c2023}
.ec-week-strip{border-color:#45494d;background:#16191b}
.ec-week-strip>button{color:#ecf7ff;border-color:#45494d}
.ec-week-strip>button[aria-pressed=true]{background:#382d1e;color:#ffe2a3}
.ec-week-strip small{font-size:14px}
.ec-app .ec-row-company{font-size:17px;color:#fff;font-weight:600}
.ec-row-content>strong{font-size:22px;color:#fff;font-weight:550}
.ec-app .ec-row-excerpt{font-size:16px;color:#ebf5fc}
.ec-row-tags,.ec-row-end,.ec-row-end>span{font-size:14px;color:#d7eeff}
.ec-row-tags svg{color:#8cd1ff}
.ec-mail-row{border-bottom-color:#45494d!important}

.ec-search-input{background:linear-gradient(125deg,#1c2023,#141719);border-color:#45494d;box-shadow:inset 0 1px 0 #ffffff12,0 22px 45px #0005}
.ec-search-input>svg{color:#90d6ff}
.ec-search-input input{font-size:19px;color:#fff;font-weight:500}
.ec-search-input input::placeholder{color:#e2f0fa;opacity:1}
.ec-search-stage>p{color:#f0f7fc;font-size:18px}
.ec-search-stage>small{color:#e6f1f9;font-size:14px}
.ec-search-symbol{color:#a0dcff;background:#1b1e21;border-color:#45494d}
.ec-search-suggestions>button{background:#191c1f;border-color:#45494d;color:#eaf7ff;font-size:15px}
.ec-search-suggestions svg{color:#8ed5ff}
.ec-search-date-filter>label,.ec-search-date-filter input{font-size:14px;color:#e7f5ff}
.ec-search-date-filter input{background:#191c1f;border-color:#45494d}
.ec-search-date-filter>label>svg{color:#90d6ff}
.ec-search-date-filter>button{color:#ffdf9e;font-size:14px}
.ec-file-stage{border-color:#45494d;background:linear-gradient(140deg,#1b1e21,#141719);box-shadow:inset 0 1px 0 #ffffff14}
.ec-file-stage-plan{background:#171f25}
.ec-file-stage-agreement{background:#23221c}
.ec-file-caption>strong{color:#fff;font-size:17px;font-weight:600}
.ec-file-caption>span{color:#e7f4fd;font-size:15px}
.ec-file-caption>small{color:#c4e8ff;font-size:14px}
.ec-file-open{background:#20262a;border-color:#45494d;color:#a4ddff}
.ec-gallery-day>h2{font-size:17px;color:#fff;font-weight:550}
.ec-date-chip{font-size:15px;color:#ffe0a0}
.ec-date-chip>span{color:#d8efff}
.ec-count{color:#e4f4ff;font-size:15px}
.ec-compose-paper{background:linear-gradient(120deg,#16191b,#111315);border-color:#45494d;box-shadow:inset 0 1px 0 #ffffff0f,0 20px 45px #0004}
.ec-compose-field{border-bottom-color:#45494d;min-height:64px}
.ec-compose-field>label{font-size:15px;color:#d6edfc;font-weight:550}
.ec-app .ec-compose-field>input,.ec-app .ec-compose-field>select{font-size:17px;color:#fff;font-weight:500}
.ec-compose-field>input::placeholder{color:#dfedf7;opacity:1}
.ec-app .ec-body-editor{font-size:18px!important;color:#fff;font-weight:500}
.ec-body-editor::placeholder{color:#e0eef8;opacity:1}
.ec-compose-bottom{border-top-color:#45494d}
.ec-compose-bottom>span,.ec-draft-status{font-size:14px;color:#e5f2fb}
.ec-draft-status>svg{color:#96e6c2}
.ec-draft-files>span{background:#1e2226;border-color:#45494d;font-size:15px}
.ec-draft-files small{color:#e1f2ff;font-size:13px}
.ec-reading-top{border-bottom-color:#45494d;font-size:15px;color:#e2f3ff}
.ec-reading-project{font-size:15px;color:#ffde98;font-weight:550}
.ec-reading-sender strong{font-size:17px;color:#fff}
.ec-reading-sender strong>span,.ec-reading-sender>div>span,.ec-reading-sender small{font-size:15px;color:#e0f0fc}
.ec-reading-account{background:#19242c;border-color:#45494d;color:#cfedff;font-size:14px}
.ec-app .ec-message-body{font-size:18px;line-height:1.9;color:#fff}
.ec-reading-receipt{font-size:14px;color:#d0edff}
.ec-reading-receipt>svg{color:#91e0ba}
.ec-reading-documents>h2{font-size:16px;color:#eff8ff}
.ec-reading-documents>h2>svg{color:#92d5ff}
.ec-reading-document>div{border-color:#45494d;background:#1a1e21}
.ec-reading-document>strong{font-size:15px;color:#fff}
.ec-reading-document>span{font-size:14px;color:#d4edff}








.ec-eli-conversation{background:#15181a;border-color:#45494d}
.ec-app .ec-eli-launcher{
  display:flex;
  align-items:center;
  gap:8px;
  margin-left:auto;
  padding:0;
  border-radius:12px;
}
.ec-eli-launcher:hover img,.ec-eli-launcher[aria-expanded=true] img{border-color:#ffe1a0}
.ec-eli-launcher img{
  display:block;
  flex:none;
  width:56px;
  height:56px;
  padding:2px;
  border-radius:50%;
  border:1px solid #bc9558;
  background:#1e1a14;
  box-shadow:0 6px 18px #0008;
  object-fit:cover;
  object-position:center 35%;
}
.ec-eli-launcher span{
  padding:8px 12px;
  border:1px solid #806542;
  border-radius:8px;
  background:linear-gradient(145deg,#2a2319,#141719);
  color:#ffe3ad;
  font-size:13px;
  font-weight:650;
  line-height:1.25;
  white-space:nowrap;
}
@media(max-width:760px){
  .ec-eli-launcher img{width:46px;height:46px}
  .ec-eli-launcher span{font-size:12px}
}
.ec-eli-options>button{background:#202427;border-color:#45494d;color:#ffe2a4;font-size:13px}
.ec-eli-conversation>p,.ec-eli-conversation .ec-eli-answer{color:#fff;font-size:15px}
.ec-eli-conversation .ec-eli-answer{background:#1d2226}
.ec-eli-conversation>small{font-size:13px;color:#dceffb}
.ec-dialog{background:#141719;border-color:#45494d}
.ec-dialog-heading{background:#1a1d20;border-bottom-color:#45494d}
.ec-document-toolbar{border-bottom-color:#45494d}
.ec-document-toolbar>span{color:#ebf6fd;font-size:14px}
.ec-dialog .ec-send-review dt,.ec-dialog .ec-send-review dd,.ec-dialog .ec-confirm{font-size:15px;color:#edf6fc}
.ec-review-note{background:#43371f;color:#ffe2a6;border-color:#b3985e;font-size:14px}
.ec-toast{background:#22272b;border-color:#45494d;color:#fff;font-size:15px}

/* Clearance for the floating assistant belongs inside the scroll area. */
.ec-app{min-height:0}
.ec-canvas-scroll{min-height:0;padding-bottom:108px;scroll-padding-bottom:108px}
.ec-list-canvas{padding-top:20px}
.ec-list-tools{justify-content:space-between;gap:12px 20px;margin-bottom:22px}
.ec-list-title{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}
.ec-app .ec-list-title h1{font-size:clamp(26px,3vw,36px);letter-spacing:-.8px;font-weight:600}
.ec-list-filters{display:flex;align-items:center;justify-content:flex-end;gap:10px;flex-wrap:wrap;margin-left:auto;min-width:0}
.ec-list-filters .ec-segmented{flex-wrap:wrap;max-width:100%}
.ec-list-count{color:#dceefb;font-size:14px}
.ec-list-day>h2{margin-bottom:12px}
.ec-list-open{padding-block:18px!important}
.ec-calendar{padding-top:20px}
.ec-calendar .ec-canvas-heading{margin-bottom:18px}
.ec-app .ec-day{min-height:clamp(88px,10.5dvh,118px);padding:8px 12px!important}
.ec-day-top{margin-bottom:5px}
.ec-day-mail{gap:5px}
.ec-app .ec-day-mail b,.ec-app .ec-day-mail .ec-calendar-subject{line-height:1.35}
.ec-app .ec-day-mail>span:nth-child(n+2)>.ec-calendar-subject{display:none}
@media(max-width:760px){.ec-calendar .ec-month-grid .ec-day{min-height:76px;padding:7px 3px!important}.ec-list-count{font-size:13px}.ec-list-filters .ec-segmented>button{font-size:12px;padding:7px 8px}}

.ec-workspace-controls{display:grid;grid-template-columns:1fr auto 1fr;gap:20px}
.ec-workspace-controls>.ec-mode-dock{grid-column:2;margin:0}
.ec-workspace-controls>.ec-mailbox-controls{grid-column:3;justify-self:end}
.ec-folder-menu>div{left:auto;right:0}
@media(max-width:1440px){.ec-workspace-controls{grid-template-columns:minmax(0,1fr) auto}.ec-workspace-controls>.ec-mode-dock{grid-column:1;justify-self:start}.ec-workspace-controls>.ec-mailbox-controls{grid-column:2}}
@media(max-width:1100px){.ec-workspace-controls{grid-template-columns:minmax(0,1fr);gap:12px}.ec-workspace-controls>.ec-mode-dock{grid-column:1;grid-row:2;justify-self:center;max-width:100%}.ec-workspace-controls>.ec-mailbox-controls{grid-column:1;grid-row:1}}

@media(max-width:1450px){.ec-list-columns,.ec-list-open{grid-template-columns:minmax(180px,1fr) minmax(210px,1.8fr) minmax(150px,.8fr);gap:17px}.ec-list-sender strong{font-size:17px}.ec-list-subject>strong{font-size:19px}.ec-list-sender .ec-sender-mark{width:40px;height:40px}}
@media(max-width:1100px){.ec-list-columns{display:none}.ec-list-open{grid-template-columns:minmax(0,1fr)}.ec-list-canvas,.ec-calendar,.ec-focused{padding:24px 22px 10px}.ec-app .ec-mode-dock>button{font-size:14px}.ec-account-control select{width:135px}.ec-app .ec-day-mail b{font-size:14px}.ec-app .ec-day-mail .ec-calendar-subject{font-size:13px}}
@media(max-width:760px){.ec-workspace-controls{padding:17px 18px 12px}.ec-account-control select{width:115px;font-size:13px}.ec-folder-menu summary{font-size:13px}.ec-sidebar nav>a,.ec-sidebar nav>button,.ec-sidebar-bottom>a,.ec-sidebar-bottom>button{font-size:0!important}.ec-return-home{font-size:0!important}.ec-list-canvas,.ec-calendar,.ec-focused{padding:22px 14px 10px;border-radius:11px}.ec-app .ec-mode-dock>button{font-size:11px}.ec-list-open{padding:23px 0!important;grid-template-columns:minmax(0,1fr)}.ec-list-sender strong{font-size:17px}.ec-list-sender>span>span{font-size:15px}.ec-list-subject>strong{font-size:19px}.ec-list-subject>span{font-size:16px}.ec-list-subject>small{font-size:13px}.ec-list-action>span{font-size:14px}.ec-list-tools .ec-segmented>button{font-size:12px;padding:8px}.ec-app .ec-day-top time{font-size:15px}.ec-app .ec-weekdays{font-size:12px}.ec-app .ec-day-mail b,.ec-app .ec-day-mail .ec-calendar-subject{display:none}.ec-app .ec-day{padding:9px 3px!important;min-height:102px}.ec-day-mail .ec-calendar-sender-mobile{font-size:12px}.ec-app .ec-day-top small{font-size:12px}.ec-search-input input{font-size:16px}.ec-search-suggestions>button{font-size:13px}.ec-search-stage>small{font-size:13px}.ec-file-caption>strong{font-size:16px}.ec-file-caption>span{font-size:14px}.ec-app .ec-compose-field>input,.ec-app .ec-compose-field>select{font-size:15px}.ec-app .ec-button{font-size:13px!important}}
@media(max-width:430px){.ec-canvas-scroll{padding-left:10px;padding-right:10px}.ec-list-canvas,.ec-calendar,.ec-focused{padding:19px 12px 8px}.ec-app .ec-mode-dock>button{font-size:10px}.ec-calendar{padding-left:7px;padding-right:7px}.ec-list-canvas>.ec-canvas-heading h1{font-size:27px}.ec-app .ec-canvas-heading>div>p{font-size:14px}.ec-app .ec-canvas-heading h1>span{font-size:15px}.ec-app .ec-list-canvas .ec-canvas-heading h1>span{margin-left:0}.ec-list-tools .ec-segmented>button{font-size:11px;padding:7px}.ec-list-sender{gap:9px}.ec-list-sender .ec-sender-mark{width:32px;height:32px;font-size:11px}.ec-list-open{grid-template-columns:minmax(0,1fr);gap:16px}.ec-list-sender strong{font-size:16px}.ec-app .ec-segmented>button{font-size:12px;padding:7px 8px}.ec-date-controls>button:first-child{font-size:12px;padding:6px 9px}.ec-app .ec-day-mail .ec-calendar-sender-mobile{font-size:11px;width:22px;height:22px}.ec-calendar-note{font-size:12px}.ec-gallery .ec-segmented>button{font-size:11px}.ec-profile small{display:none}}
/* Keep the mail content close to the controls, including on short displays. */
.ec-workspace-controls{padding-block:14px;gap:12px}
.ec-canvas-scroll{padding-top:8px}
.ec-calendar,.ec-list-canvas{padding-top:16px}
.ec-calendar{max-width:1360px;margin-inline:auto}
.ec-calendar .ec-canvas-heading{margin-bottom:12px}
.ec-calendar .ec-canvas-heading h1{font-size:clamp(30px,3vw,42px)}
.ec-app .ec-day{min-height:clamp(76px,10dvh,106px);padding:7px 10px!important}
.ec-app .ec-day-top time{font-size:16px}
.ec-day-top{min-height:20px;margin-bottom:4px}
.ec-day-mail{gap:4px}
.ec-app .ec-day-mail b{font-size:15px}
.ec-app .ec-day-mail em{font-size:12px}
.ec-app .ec-day-count{padding:1px 6px;border-radius:4px;background:#ffffff10;color:#f4f6f8;font-size:11px;white-space:nowrap}
.ec-app .has-multiple .ec-day-count{background:#d79f4524;color:#ffe3ac}
.ec-day.has-multiple .ec-day-mail{gap:2px}
.ec-day.has-multiple .ec-day-mail>span{background:#ffffff08;border-radius:2px;padding-left:5px}
.ec-app .has-multiple .ec-day-mail b{font-size:13px;line-height:17px}
.ec-list-tools{margin-bottom:14px}
.ec-list-day{margin-bottom:12px}
.ec-list-day>h2{margin-bottom:8px}
.ec-list-columns{padding-bottom:8px}
.ec-list-canvas .ec-list-open{padding-block:10px!important}
.ec-list-subject{gap:4px}
.ec-list-canvas{max-width:1480px;margin-inline:auto}
.ec-canvas-scroll:has(> .ec-canvas-inner > .ec-list-canvas){overflow:hidden;padding-bottom:48px}
.ec-canvas-inner:has(> .ec-list-canvas),.ec-list-canvas{height:100%}
.ec-list-canvas{display:flex;flex-direction:column}
.ec-list-tools{flex:none}
.ec-list-messages{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none}
.ec-list-messages::-webkit-scrollbar{display:none}
.ec-list-messages:focus-visible{outline:2px solid var(--ec-amber);outline-offset:-2px}
@media(max-width:760px){.ec-canvas-scroll:has(> .ec-canvas-inner > .ec-list-canvas){padding-bottom:84px}}
.ec-list-sender-meta{display:flex;align-items:center;flex-wrap:wrap;gap:3px 10px}
.ec-list-sender-meta time{color:#dce8ef;font-size:13px;white-space:nowrap}
.ec-list-sender-meta svg{color:#ffda86;flex-shrink:0}
.ec-list-live .ec-list-sender-meta>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#bec9d1;font-size:14px}
.ec-list-live .ec-list-subject>span{color:#cbd5dc}
@media(min-width:1001px){.ec-list-live :is(.ec-list-columns,.ec-list-open){grid-template-columns:minmax(220px,1fr) minmax(0,2.65fr)}}
@media(max-width:1000px){.ec-list-live .ec-list-open{grid-template-columns:minmax(0,1fr)}}

.ec-search-stage{padding-block:clamp(24px,7dvh,68px)}
.ec-canvas-scroll:has(> .ec-canvas-inner > .ec-search-canvas:not(.has-query)){
  display:flex;
  flex-direction:column;
  padding-block:8px;
}
.ec-canvas-inner:has(> .ec-search-canvas:not(.has-query)){margin-block:auto}
.ec-search-canvas:not(.has-query) .ec-search-stage{padding-block:0}
.ec-search-canvas:not(.has-query) .ec-search-stage h1{font-size:clamp(26px,4.5vw,52px)}
.ec-search-heading{display:flex;flex-direction:column;align-items:center}
.ec-search-input{max-width:850px;min-height:76px}
.ec-search-eli-orb{
  display:grid;
  place-items:center;
  width:clamp(102px,12vw,160px);
  aspect-ratio:1;
  margin-bottom:12px;
  overflow:hidden;
  mix-blend-mode:screen;
}
.ec-search-eli-orb video{display:block;width:100%;height:100%;object-fit:cover}
@media(min-width:761px) and (min-height:700px){
  .ec-search-canvas:not(.has-query) .ec-search-stage{position:relative}
  .ec-search-canvas:not(.has-query) .ec-search-heading{
    position:absolute;
    inset-inline:0;
    bottom:calc(100% + 20px);
  }
  .ec-search-canvas:not(.has-query) .ec-search-input{margin-top:0}
}
@media(max-width:760px){.ec-search-input{min-height:64px}}
.ec-canvas-scroll:has(> .ec-canvas-inner > .ec-documents){overflow:hidden;padding-bottom:88px}
.ec-canvas-inner:has(> .ec-documents){height:100%}
.ec-documents{
  display:flex;flex-direction:column;height:100%;padding:clamp(12px,2vw,24px);
  border:1px solid #383c40;border-radius:18px;background:linear-gradient(160deg,#171a1d,#101214 72%);
}
.ec-documents-header{
  position:relative;z-index:2;display:flex;flex:none;align-items:center;justify-content:space-between;
  flex-wrap:wrap;gap:12px;padding-bottom:12px;border-bottom:1px solid #ffffff14;
}
.ec-app .ec-documents-header h1{font-size:clamp(25px,3vw,38px);letter-spacing:-1px}
.ec-documents-controls{position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:6px;max-width:100%}
.ec-documents-controls .ih-mail-scope{position:static;align-self:center;margin:0}
.ec-documents-type{position:relative;max-width:100%}
.ec-app .ec-documents-type>select,.ec-app .ec-documents-controls .ih-mail-scope>summary,.ec-app .ec-documents-browse{
  min-height:40px;padding:7px 11px;border:1px solid #8d704b75;border-radius:10px;
  background:linear-gradient(150deg,#28251f,#1b1d20 76%);box-shadow:inset 0 1px #ffffff0b;
  color:#f1e8dc;font-size:13px;font-weight:550;transition:background 160ms ease,border-color 160ms ease;
}
.ec-app .ec-documents-type>select{appearance:none;max-width:100%;padding-inline:34px 28px;cursor:pointer}
.ec-documents-filter-icon{color:#e3b979;flex:none}
.ec-documents-filter-chevron{color:#c3ac8b;flex:none}
.ec-documents-type>svg{position:absolute;top:50%;transform:translateY(-50%);pointer-events:none}
.ec-documents-type>.ec-documents-filter-icon{left:11px}
.ec-documents-type>.ec-documents-filter-chevron{right:9px}
.ec-app .ec-documents-controls .ih-mail-scope>summary{display:flex;align-items:center;gap:7px;list-style:none;white-space:nowrap}
.ec-documents-controls .ih-mail-scope>summary::-webkit-details-marker{display:none}
.ec-documents-controls .ih-mail-scope[open] .ec-documents-filter-chevron{transform:rotate(180deg)}
.ec-app .ec-documents-browse{display:none}
.ec-app .ec-documents-type>select:hover,.ec-app .ec-documents-type[data-filtered=true]>select,
.ec-app .ec-documents-controls .ih-mail-scope>summary:hover,.ec-app .ec-documents-controls .ih-mail-scope[open]>summary,
.ec-app .ec-documents-controls .ih-mail-scope>summary:has([data-filtered=true]){
  color:#ffe0a8;border-color:#bf955e;background:#342b20;
}
.ec-documents-controls .ih-mail-scope-options{width:min(230px,calc(100vw - 48px))}
.ec-documents-body{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:none}
.ec-documents-body::-webkit-scrollbar,.ec-document-files::-webkit-scrollbar{display:none}
.ec-document-date{display:block;padding-top:8px;color:#c7d2dd;text-align:center;font-size:12px}
.ec-document-deck{
  display:grid;place-items:center;height:clamp(205px,43dvh,440px);overflow:hidden;
  background:radial-gradient(ellipse at 50% 58%,#34332b58,transparent 62%);
}
.ec-document-coverflow{width:100%;height:100%;display:flex;align-items:center;justify-content:center;user-select:none}
.ec-document-coverflow:focus-visible{outline:2px solid var(--ec-amber);outline-offset:-2px;border-radius:12px}
.ec-document-coverflow .cool-slide-gallery-card{background:#1b1e22;box-shadow:0 16px 34px #0008,inset 0 0 0 1px #ffffff1f}
.ec-document-coverflow .ec-pdf-renderer,.ec-document-coverflow .ec-pdf-renderer>div{
  width:100%;height:100%;margin:0;padding:0;display:grid;place-items:center;
}
.ec-document-coverflow .ec-pdf-renderer{position:relative}
.ec-document-coverflow .ec-pdf-renderer>p{position:absolute;inset-inline:8px;text-align:center;font-size:13px;color:#e0e8ef}
.ec-document-coverflow .ec-pdf-renderer canvas,.ec-document-photo{
  display:block;width:auto;height:auto;max-width:100%;max-height:100%;object-fit:contain;margin:0;border-radius:0;box-shadow:none;
}
.ec-document-unavailable{display:grid;height:100%;align-content:center;justify-items:center;gap:10px;color:#d7dfe8}
.ec-document-selection{
  display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:8px 16px;
  padding:10px 0 12px;border-bottom:1px solid #ffffff14;
}
.ec-document-stepper{display:flex;align-items:center;gap:5px;color:#c7d2dd;font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}
.ec-app .ec-document-stepper>button{display:grid;place-items:center;width:36px;height:36px;border:1px solid #ffffff24;border-radius:9px;background:#ffffff06}
.ec-app .ec-document-stepper>button:hover:not(:disabled){background:#ffffff11}
.ec-document-identity{min-width:0;text-align:center}
.ec-document-identity h2{font-size:16px;overflow-wrap:anywhere}
.ec-document-identity p{font-size:12px;color:#c7d2dd}
.ec-document-strip{padding-top:10px}
.ec-document-files{display:flex;gap:14px;overflow:auto;scrollbar-width:none;padding:3px}
.ec-document-day{min-width:0;flex:none}
.ec-app .ec-document-day h3,.ec-dialog .ec-document-day h3{font-size:12px;font-weight:550;color:#cbd4df;margin:0 0 5px}
.ec-document-day>div{display:flex;gap:5px}
.ec-app .ec-document-day button,.ec-dialog .ec-document-day button{
  display:flex;align-items:center;gap:6px;max-width:174px;padding:6px 9px;border:1px solid #ffffff24;border-radius:8px;
  background:#ffffff06;color:#ecf2f8;font-size:12px;text-align:left;
}
.ec-app .ec-document-day button[aria-current=true]{background:#ad824631;border-color:#b790547c;color:#ffe0a8}
.ec-document-day button>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ec-document-day button>svg,.ec-document-day button>img{flex:none}
.ec-document-day button>img{width:18px;height:18px;object-fit:cover;border-radius:3px}
.ec-document-browser{padding:14px;max-height:min(66dvh,580px);overflow:auto}
.ec-document-browser .ec-document-files,.ec-document-browser .ec-document-day>div{display:grid;gap:8px}
.ec-app .ec-document-browser .ec-document-day button{min-height:42px;width:100%;max-width:none}
@media(min-width:901px) and (min-height:741px){.ec-document-deck{height:clamp(360px,49dvh,510px)}}
@media(max-width:900px), (max-height:740px){
  .ec-document-strip{display:none}
  .ec-app .ec-documents-browse{display:inline-block}
}
@media(max-width:560px){
  .ec-canvas-scroll:has(> .ec-canvas-inner > .ec-documents){padding-bottom:78px}
  .ec-app .ec-documents-type>select,.ec-app .ec-documents-controls .ih-mail-scope>summary,.ec-app .ec-documents-browse{font-size:12px}
  .ec-app .ec-documents-type>select{padding-inline:29px 22px}
  .ec-documents-type>.ec-documents-filter-icon{left:8px}
  .ec-documents-type>.ec-documents-filter-chevron{right:6px}
  .ec-app .ec-documents-controls .ih-mail-scope>summary,.ec-app .ec-documents-browse{padding-inline:8px}
  .ec-document-deck{height:clamp(175px,39dvh,315px)}
  .ec-document-selection{grid-template-columns:1fr auto}
  .ec-document-identity{grid-column:1/-1;grid-row:1;text-align:left}
}
.ec-compose-paper{display:flex;flex-direction:column;margin-top:0;border-radius:16px}
.ec-compose-header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 16px;padding-block:8px;border-bottom:1px solid #45494d}
.ec-compose-header h1{font-size:clamp(26px,3vw,42px)}
.ec-compose-field{min-height:50px}
.ec-app .ec-body-editor{flex:1 0 auto;min-height:clamp(220px,34dvh,340px);padding-block:16px}
@media(min-width:861px){
  .ec-canvas-scroll:has(> .ec-canvas-inner > :is(.ec-compose-stage,.ec-contacts)){
    padding-bottom:48px;
    scroll-padding-bottom:48px;
  }
  .ec-canvas-inner:has(> :is(.ec-compose-stage,.ec-contacts)){
    display:grid;
    grid-template-columns:minmax(0,1fr);
    min-height:100%;
  }
  .ec-compose-stage{display:grid;grid-template-columns:minmax(0,1fr)}
  .ec-contacts{width:100%}
}
@media(max-width:1100px){.ec-list-open{gap:8px 14px}}
@media(max-width:760px){
  .ec-workspace-controls{padding-block:10px;gap:8px}
  .ec-calendar .ec-canvas-heading{gap:8px}
  .ec-calendar-controls{margin-top:0}
  .ec-calendar .ec-month-grid .ec-day{min-height:64px;padding:5px 3px!important}
  .ec-day-count>span{display:none}
  .ec-app .ec-day-count{padding:0 3px}
  .ec-day.has-multiple .ec-day-mail>span{width:100%;height:4px;padding:0;border:0;background:var(--sender-color)}
  .ec-app .ec-day.has-multiple .ec-calendar-sender-mobile{display:none}
  .ec-app .ec-day-top time{font-size:14px}
  .ec-app .ec-day-top small{display:inline;font-size:10px}
  .ec-list-subject>span{-webkit-line-clamp:1}
}
`;
