export const inboxNavigationStyles = `
.mb-app.ih-app{display:block}
.ec-app.ih-app{flex-direction:column}
.mb-app.ih-setup-app{display:flex;flex-direction:column;height:100dvh;min-height:0}
.ih-setup-app>.ih-topbar{flex-shrink:0}
.ec-app .ih-topbar{flex-shrink:0}
.ec-app .ih-nav a{line-height:normal}
.ih-topbar{display:flex;align-items:center;justify-content:center;min-height:52px;width:100%;position:relative;z-index:100;padding:4px 12px}
.ih-nav a{text-decoration:none}
.ih-nav a:not([aria-current]):hover{color:#ffffffcc!important;background:#ffffff0f!important}
.ih-app .ih-nav a:focus-visible{outline:2px solid #fff;outline-offset:2px}
.ih-nav .ih-email-source{display:flex;flex:none;align-items:center;gap:2px;padding:2px;border:1px solid #ffffff18;border-radius:999px;background:#0b0d0e;white-space:nowrap}
.ih-nav .ih-email-source a{display:flex;align-items:center;justify-content:center;min-height:30px;padding:5px 11px;border-radius:999px;color:#e3e5e8;font-size:13px}
.ih-nav .ih-email-source a[aria-current]{background:#f4f4f4;color:#111;font-weight:650}
.ih-workspace{display:grid;grid-template-columns:66px minmax(0,1fr);gap:14px;align-items:start}
.ih-view-tabs{display:grid;gap:5px;padding:5px;border:1px solid var(--card-border,#2c2c2e);border-radius:12px;background:var(--panel,#1c1c1e)}
.ih-view-tabs>button{display:flex;min-width:0;min-height:64px;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:7px 2px;color:#ccd8e0;background:none;border:1px solid transparent;border-radius:8px;text-align:center;font-size:10px;line-height:1.25}
.ih-view-tabs>button:hover{background:#ffffff0c}
.ih-view-tabs>button[aria-selected=true]{color:#ffe0aa;background:#392d20;border-color:#b6895066}
.ih-view-tabs>button:focus-visible{outline-offset:-2px}
/* Keep each workspace centered WITH its remote beside it, instead of leaving the remote at the viewport edge. */
.ih-canvas-layout{--ih-panel-width:1168px;display:grid;grid-template-columns:58px minmax(0,1fr);gap:12px;width:min(calc(100% - 24px),calc(var(--ih-panel-width) + 70px));margin-inline:auto;flex:1;min-height:0;padding:34px 0 0}
.ih-centered-layout{padding-top:clamp(34px,10dvh,80px)}
.ih-search-layout{--ih-panel-width:1100px}
.ih-canvas-layout>.ec-workspace{overflow:hidden}
.ih-canvas-layout .ec-canvas-scroll{padding-inline:0;padding-top:0}
.ih-canvas-remote{position:relative;z-index:30;min-width:0;display:grid;align-content:start;gap:8px}
:is(.ih-canvas-remote,.ih-view-picker)>.ih-view-tabs{max-height:calc(100dvh - 152px);overflow:auto;scrollbar-width:none;padding:4px;gap:3px}
.ih-canvas-remote .ih-view-tabs>button{min-height:57px;gap:5px;padding:5px 2px;font-size:9px}
.ih-canvas-remote .ih-view-tabs svg{width:16px;height:16px}
.ih-mail-scope{position:relative;z-index:20;align-self:flex-end;margin-bottom:5px}
.ih-mail-scope>summary{padding:4px 9px;border:1px solid #39393d;border-radius:8px;background:#1c1c1e;color:#dce9f3;font-size:12px;cursor:pointer}
.ih-mail-scope[open]>summary,.ih-mail-scope>summary:hover{border-color:#b68950;color:#ffe0aa}
.ih-mail-scope-options{position:absolute;right:0;top:calc(100% + 6px);width:min(250px,calc(100vw - 35px));padding:14px;display:grid;gap:12px;background:#1c1c1e;border:1px solid #45454a;border-radius:10px;box-shadow:0 18px 45px #0009}
.ih-mail-scope-options label{display:grid;gap:5px;min-width:0;font-size:13px;color:#ecf2f7}
.ih-mail-scope-options select{width:100%;min-width:0;text-overflow:ellipsis;color:#fff;background:#101113;padding:8px;border:1px solid #48484d;border-radius:6px}
.ec-list-filters .ec-segmented{position:relative}
.ec-list-filters .ih-mail-scope{position:static;align-self:center;margin-bottom:0}
.ec-list-filters .ih-mail-scope>summary{
 display:flex;align-items:center;gap:6px;padding:8px 12px;border:0;border-radius:5px;background:transparent;
 color:#edf6fd;font-size:14px;font-weight:550;white-space:nowrap;list-style:none;
}
.ec-list-filters .ih-mail-scope>summary::-webkit-details-marker{display:none}
.ec-list-filters .ih-mail-scope>summary::after{content:'';width:5px;height:5px;border:solid currentColor;border-width:0 1px 1px 0;transform:rotate(45deg)}
.ec-list-filters .ih-mail-scope[open]>summary,.ec-list-filters .ih-mail-scope>summary:hover{background:#30271c;color:#ffe0a8}
@media(max-width:760px){.ec-list-filters .ih-mail-scope>summary{padding:7px 8px;font-size:12px}}
@media(max-width:430px){.ec-list-filters .ih-mail-scope>summary{padding:7px;font-size:11px}}
.ih-scene{position:relative;min-width:0;height:var(--ih-face-height);overflow:clip;overflow-clip-margin:3px}
.ih-block{position:absolute;inset:0;transform-style:preserve-3d;pointer-events:none}
.ih-face{position:absolute;inset:0 auto auto 0;width:100%;backface-visibility:hidden;pointer-events:none}
.ih-face[aria-hidden=false]{pointer-events:auto}
.ih-scene[data-reduced=true] .ih-face[aria-hidden=true]{visibility:hidden}
@media(min-width:1021px){
 .mb-layout>.ih-workspace:has(>.ih-scene[data-view=screen]){contain:size;align-self:stretch;grid-template-rows:minmax(0,1fr)}
 .ih-scene[data-view=screen],.ih-scene[data-view=screen] #ih-face-screen,
 .ih-scene[data-view=screen] #ih-face-screen>div,.ih-scene[data-view=screen] .rd-board{height:100%}
 .ih-scene[data-view=screen] .rd-board,.ih-scene[data-view=screen] .tv-screen{display:flex;flex-direction:column}
 .ih-scene[data-view=screen] .rd-content{flex:1;min-height:0}
 .ih-scene[data-view=screen] .tv-screen,.ih-scene[data-view=screen] .rd-desk{height:100%;min-height:0}
 .ih-scene[data-view=screen] .tv-request{flex:1;min-height:0;overflow:auto;scrollbar-width:none}
 .ih-scene[data-view=screen] .rd-request-list{min-height:0;overflow:auto}
}
.ih-memory{max-width:780px;margin:0 auto;padding:34px 24px 48px}
.ih-memory h1{font-size:32px;font-weight:550;margin:0 0 16px}
@media(max-width:860px){
 .ih-workspace{grid-template-columns:minmax(0,1fr);gap:10px}
 .ih-view-tabs{display:flex;justify-self:start}
 .ih-view-tabs>button{min-height:38px;flex-direction:row;padding:6px 9px;font-size:12px}
 .ih-canvas-layout{width:calc(100% - 24px);grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:10px;padding-top:8px}
 .ih-canvas-remote{display:flex;align-items:flex-start;flex-wrap:wrap;gap:5px}
 .ih-canvas-remote .ih-view-tabs>button{min-height:38px;flex-direction:row;padding:6px 9px;font-size:12px}
 :is(.ih-canvas-remote,.ih-view-picker)>.ih-view-tabs{flex-wrap:wrap;max-height:none;overflow:visible}
}
@media (min-width:861px) and (max-height:760px){
 .ih-centered-layout{padding-top:34px}
}
@media(max-width:600px){.ih-nav a{min-height:44px}}
@media(max-width:440px){
 .ih-view-tabs>button{font-size:11px;padding-inline:6px}
}
.ih-docked-layout{width:min(calc(100% - 24px),var(--ih-panel-width));grid-template: minmax(0,1fr) / minmax(0,1fr);gap:0}
.ih-docked-layout.ih-list-layout{--ih-panel-width:1270px;padding-top:12px}
.ih-docked-layout>.ih-canvas-remote{
 position:fixed;inset:auto auto max(23px,env(safe-area-inset-bottom)) max(28px,env(safe-area-inset-left));
 z-index:40;display:block;
}
.ih-view-picker{
 display:grid;width:min(224px,calc(100vw - 30px));border:1px solid #ffffff28;border-radius:18px;overflow:hidden;
 background:linear-gradient(150deg,#24262aee,#111418f5);backdrop-filter:blur(20px);
 box-shadow:inset 0 1px #ffffff0f,0 14px 40px #0008;
}
.ih-view-picker-tray{display:grid;grid-area:1/1;align-self:end;grid-template-rows:0fr;visibility:hidden;transition:grid-template-rows 200ms cubic-bezier(.22,.75,.25,1)}
.ih-view-picker[data-expanded=true] .ih-view-picker-tray{grid-template-rows:1fr;min-height:52px;visibility:visible}
.ih-view-picker-clip{min-height:0;overflow:hidden}
.ih-view-picker .ih-view-tabs{
 position:relative;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 12px;
 padding:7px;border:0;border-radius:0;background:none;
}
.ih-view-picker .ih-view-tabs::after{content:'';position:absolute;inset:10px auto 10px 50%;width:1px;background:#ffffff15;pointer-events:none}
.ec-app .ih-view-picker .ih-view-tabs>button{
 min-height:52px;flex-direction:column;gap:5px;padding:5px 3px;border:1px solid transparent;
 border-radius:10px;background:#ffffff08;color:#e9edf1;font-size:10px;font-weight:550;
}
.ec-app .ih-view-picker .ih-view-tabs>button:hover{background:#ffffff14}
.ec-app .ih-view-picker .ih-view-tabs>button[aria-selected=true]{
 border-color:#c69a5b70;background:#c8954b29;box-shadow:inset 0 1px #ffdc9d16;color:#ffe0a8;
}
.ec-app .ih-view-picker-trigger{
 display:flex;grid-area:1/1;align-self:end;align-items:center;gap:9px;width:100%;min-height:52px;padding:8px 14px;
 border:0;color:#f5dfba;font-size:13px;font-weight:600;
 line-height:1.2;white-space:nowrap;transition:background-color 160ms ease;
}
.ec-app .ih-view-picker-trigger[hidden]{display:none}
.ih-view-picker-trigger>svg{flex:none}
.ih-view-picker-trigger>span{flex:1;text-align:left}
.ec-app button.ih-view-picker-trigger:hover{background:#c8954b17}
.ec-app button.ih-view-picker-trigger:focus-visible{outline-offset:-4px}
@media(max-width:760px){
 .ih-docked-layout>.ih-canvas-remote{left:max(15px,env(safe-area-inset-left));bottom:max(15px,env(safe-area-inset-bottom))}
 .ih-docked-layout:has(.ih-view-picker[data-expanded=true]) .ec-canvas-scroll:not(:has(.ec-list-canvas,.ec-documents)){padding-bottom:210px;scroll-padding-bottom:210px}
}
@media(prefers-reduced-motion:reduce){
 .ih-view-picker-tray,.ec-app .ih-view-picker-trigger{transition:none}
}
`;
